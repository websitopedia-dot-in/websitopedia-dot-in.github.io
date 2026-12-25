/* ---------- one field, 52 weeks long ---------- */

const BUILD = (M) => ({ year: (el) => yearView(M, el), store: (el) => storeView(M, el), mat: (el) => matView(M, el) });
const B = window.BONA, YEAR = 365, WK = 2.4, DAY = WK / 7;       // metres of field for a week, a day
const PLOT = { x: [-8.4, -3.5, 3.5, 8.4], w: 4.6 }, EDGE = 14.6, BACK = 24, AHEAD = YEAR - BACK;
const FOG = '#f2c11f', lite = low || coarse, SEE = lite ? 74 : 112;   // the haze, and how far the field is drawn

/* The ground is a cane mat: strips along the field are land, strips across it are
   days. Its colour is what stands on that land on that day (cloth). */
function clothTexture() {
  const N = 1460, data = new Uint8Array(N * 8 * 4), c = new Color(), h = new Color();
  const cane = col('#d9b566'), path = col('#e8cd8a'), edge = col('#cda24f');
  for (let j = 0; j < N; j++) {
    const d = (j + 0.5) / N * YEAR;
    for (let i = 0; i < 8; i++) {
      c.copy(i === 0 || i === 7 ? edge : i === 3 || i === 4 ? path : cane);
      const plot = { 1: 0, 2: 1, 5: 2, 6: 3 }[i];
      if (plot !== undefined) for (const b of B.blocks) {
        if (b.plot !== plot) continue; const t = ((d - b.a + YEAR) % YEAR) / (b.b - b.a); if (t > 1) { if (t < 1 + 12 / (b.b - b.a)) c.lerp(col('#c79a45'), 0.8); continue; }
        const K = CROPS[b.c]; trackC(K.body, t, h); const hh = track(K.hh, t); if (hh > 0) h.lerp(trackC(K.head, t, mixC), hh * (b.c === 'mustard' ? 0.75 : 0.42));
        c.lerp(h, 0.82 * smooth(0.03, 0.45, t));
      }
      const q = (j * 8 + i) * 4; c.convertLinearToSRGB(); data[q] = c.r * 255; data[q + 1] = c.g * 255; data[q + 2] = c.b * 255; data[q + 3] = 255;
    }
  }
  const t = new DataTexture(data, 8, N, RGBAFormat); t.colorSpace = SRGBColorSpace; t.wrapT = RepeatWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}
const mixC = new Color();

// colour and light for a 2 over 2 weave of cane, in metres
const WEAVE = `
  vec4 weave(vec2 p, float s, out vec3 nn) {
    vec2 q = p / s, id = floor(q), f = fract(q) - 0.5;
    float over = step(mod(id.x + id.y, 4.0), 1.5), run = mod(id.x + id.y, 4.0);
    float a = mix(f.y, f.x, over), l = mix(p.x, p.y, over);           // across and along the strip on top
    float e = 1.0 - smoothstep(0.36, 0.5, abs(a));
    float fib = 0.93 + 0.07 * sin(a * 40.0 + sin(l * 3.0) * 2.0);
    float who = fract(sin(dot(vec2(over > 0.5 ? id.x : -id.y, over * 7.0 + 1.0), vec2(127.1, 311.7))) * 43758.5);
    nn = over > 0.5 ? vec3(a * 0.9, 0.0, 0.0) : vec3(0.0, a * 0.9, 0.0);
    return vec4(vec3(fib * (0.86 + 0.24 * who) * (0.35 + 0.65 * e)), over);
  }`;
function weaveMat(cloth, uZ) {
  const m = std('#ffffff', 0.72);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCloth: { value: cloth }, uZ });
    s.vertexShader = `varying vec3 vP;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;');
    s.fragmentShader = `uniform sampler2D uCloth; uniform float uZ; varying vec3 vP; ${WEAVE}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `
        float day = (vP.y + uZ) / ${DAY.toFixed(6)}; vec2 wp = vec2(vP.x, vP.y + uZ); float ax = abs(vP.x);
        float ci = ax < 1.2 ? (vP.x < 0.0 ? 3.0 : 4.0) : ax < 5.95 ? (vP.x < 0.0 ? 2.0 : 5.0) : ax < 10.8 ? (vP.x < 0.0 ? 1.0 : 6.0) : (vP.x < 0.0 ? 0.0 : 7.0);
        vec3 nn; vec4 w = weave(wp, 0.17, nn); float far = clamp(length(fwidth(wp)) * 7.0, 0.0, 1.0);
        vec3 base = texture2D(uCloth, vec2((ci + 0.5) / 8.0, day / ${YEAR}.0)).rgb;
        // dyed strips: the borders of the path and the edge pattern
        float dy = step(1.2, ax) * step(ax, 1.5) + step(10.8, ax) * step(ax, 11.1) + step(${(EDGE - 0.6).toFixed(2)}, ax);
        vec2 dq = vec2(ax - 12.55, mod(wp.y, 2.4) - 1.2); float dia = abs(dq.x) + abs(dq.y); if (ax > 11.1) dy += step(0.75, dia) * step(dia, 1.05) + step(dia, 0.35);
        base = mix(base, vec3(0.17, 0.008, 0.02), clamp(dy, 0.0, 1.0) * (0.55 + 0.45 * w.a));
        diffuseColor.rgb = base * mix(w.rgb * 1.16, vec3(0.86), far);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (1.0 - far) * (nn.x * vec3(1.0, 0.0, 0.0) + nn.y * vec3(0.0, 0.35, -0.9)));`);
  };
  return m;
}

function clothBoard(lines, w, h, bg, fg) {
  const t = tex(768, Math.round(768 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.fillRect(0, 0, W, H * 0.045); g.fillRect(0, H * 0.955, W, H * 0.045);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([s, y, size, wt]) => { let z = size * H; g.font = `${wt} ${z}px ${BODY}`; while (g.measureText(s).width > W * 0.9) { z *= 0.94; g.font = `${wt} ${z}px ${BODY}`; } g.fillText(s, W / 2, y * H); });
  });
  return new Mesh(new PlaneGeometry(w, h), std('#ffffff', 0.85, 0, { map: t, side: DoubleSide }));
}

const FOLK = [
  { kind: 'saree', top: '#7a1626', bot: '#f0c22a', trim: '#7a1626', hair: 'bun', h: 1.55, skin: '#8f5b3c' },
  { kind: 'saree', top: '#1f5b3a', bot: '#c23a22', trim: '#f3d98a', hair: 'bun', h: 1.53, skin: '#9a6444' },
  { kind: 'man', top: '#f1efe6', bot: '#2f5f7a', hair: 'short', sleeve: 0.6, h: 1.66, skin: '#7c4c31', shoe: '#4b3626' },
  { kind: 'man', top: '#b9452b', bot: '#dcd3bb', hair: 'short', sleeve: 0.6, h: 1.68, skin: '#8a5636', shoe: '#4b3626' },
];
const POSE = { stand: [0.05, 0.12, -0.15, 0.05, 0.12, -0.15, 0, 0], cut: [-0.95, 0.05, -0.6, -0.8, 0.1, -0.9, 0.45, -0.04], carry: [-0.75, 0, -0.75, -0.75, 0, -0.75, 0.05, 0], sow: [-0.4, 0.05, -1.3, -0.9, 0.35, -0.3, 0.3, 0] };
function folk(i, pose, bend = 0) { const p = person(FOLK[i]); p.set(POSE[pose]); if (bend) { const G = p.body; G.rotation.x = bend; G.position.z = -0.35 * bend; } return p.g; }
function sackGeo() { const g = lathe([[0, 0], [0.2, 0.01], [0.25, 0.08], [0.265, 0.35], [0.24, 0.6], [0.13, 0.72], [0.06, 0.76], [0.1, 0.84], [0, 0.85]], 14); return g; }
function sacks(M, n, R) { const g = new Group(); for (let i = 0; i < n; i++) { const s = new Mesh(sackGeo(), M.sack); s.position.set((i % 3) * 0.56 + R() * 0.06, i >= 3 ? 0.62 : 0, (i % 2) * 0.12); if (i >= 3) { s.position.x += 0.28; s.scale.y = 0.95; } s.scale.z = 0.8; s.rotation.y = R(); g.add(s, cyl(0.075, 0.075, 0.04, M.maroon, s.position.x, s.position.y + 0.74 * s.scale.y, s.position.z, 8)); } return g; }

// a betel-nut palm: a thin ringed trunk, a green crownshaft and a small crown
function areca(R, h) {
  const g = new Group(), tm = std('#a89880', 0.9); g.add(cyl(0.07, 0.1, h, tm, 0, h / 2, 0, 7), cyl(0.06, 0.085, 0.75, std('#7f9a4a', 0.6), 0, h + 0.35, 0, 7));
  for (let y = 0.6; y < h; y += 0.55) g.add(cyl(0.088, 0.088, 0.03, std('#7d705d', 0.9), 0, y, 0, 7));
  const p = new Plant(31); for (let i = 0; i < 8; i++) { const a = i * 0.785 + R() * 0.3, L = 1.7 + R() * 0.4; p.leaf(0, 0, 0, a, L, 0.42, 0.7 - (i % 2) * 0.35, 1.0, 0.5, 1, 5); }
  const l = new Mesh(p.done(), std('#4d8a34', 0.7, 0, { vertexColors: true, side: DoubleSide })); l.position.y = h + 0.7; g.add(l);
  for (let i = 0; i < 6; i++) g.add(ball(0.055, std('#d98a2b', 0.5), Math.cos(i) * 0.14, h - 0.05 - (i % 2) * 0.1, Math.sin(i) * 0.14, 6)); return g;
}
// a homestead: mud plinth, woven walls and a tin roof
function house(M, tint) {
  const g = new Group(), W = 3.4, D2 = 2.3; g.add(box(W + 0.5, 0.35, D2 + 0.5, M.mud, 0, 0.17, 0), box(W, 1.7, D2, std('#d2ab62', 0.85), 0, 1.2, 0));
  for (let i = 0; i <= 6; i++) for (const z of [-1, 1]) g.add(box(0.07, 1.72, 0.05, M.bamboo, lerp(-W / 2, W / 2, i / 6), 1.2, z * (D2 / 2 + 0.01))); for (const y of [0.75, 1.25, 1.75]) for (const z of [-1, 1]) g.add(box(W, 0.05, 0.06, M.bamboo, 0, y, z * (D2 / 2 + 0.02)));
  for (const s of [-1, 1]) g.add(box(0.62, 1.35, 0.05, std(tint, 0.7), 0, 1.02, s * (D2 / 2 + 0.05)));
  for (const s of [-1, 1]) { const r = box(W + 0.9, 0.05, 1.75, std('#aeb9b8', 0.4, 0.3), 0, 2.48, s * 0.74); r.rotation.x = s * 0.5; g.add(r); for (let i = 0; i < 15; i++) { const k = box(0.05, 0.05, 1.75, std('#8f9c9b', 0.4, 0.3), lerp(-W / 2 - 0.4, W / 2 + 0.4, i / 14), 2.52, s * 0.74); k.rotation.x = s * 0.5; g.add(k); } }
  const gb = new Shape(); gb.moveTo(-D2 / 2, 0); gb.lineTo(D2 / 2, 0); gb.lineTo(0, 0.68); for (const s of [-1, 1]) { const m = new Mesh(new ShapeGeometry(gb), std('#c79c52', 0.85, 0, { side: DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(s * W / 2, 2.05, 0); g.add(m); }
  return g;
}

function yearView(M, el) {
  const g = new Group(), field = new Group(), R = rng(8); g.add(field);
  const things = [];   // { d, o, near } placed by their day; shown in the year that lies ahead
  const put = (o, d, x, y = 0, reach = YEAR) => { const p = new Group(); p.add(o); o.position.set(x, y, 0); field.add(p); things.push({ d, o: p, reach }); return p; };

  const edge = () => { things[things.length - 1].edge = true; };

  /* ground */
  const uZ = { value: 0 }, L = YEAR * DAY, ground = new Mesh(new PlaneGeometry(EDGE * 2, L), weaveMat(clothTexture(), uZ)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const fringe = new Group(); g.add(fringe); { const l = []; for (let i = 0; i < 96; i++) for (const e of [0, 1]) l.push({ p: [lerp(-EDGE + 0.15, EDGE - 0.15, i / 95), 0.01, e ? -L - 0.45 : 0.45], s: [0.24, 0.03, 0.9 + R() * 0.5], r: [0, (R() - 0.5) * 0.3, 0], c: i % 8 ? '#dcb765' : '#6b1022' }); fringe.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.7), l, false)); }

  /* crops, in pieces of ten days */
  const mats = [swayMat(1), swayMat(1)], chunks = [], cc = new Color(); const thin = low ? 1.45 : lite ? 1.2 : 1;
  for (const b of B.blocks) {
    const K = CROPS[b.c], life = b.b - b.a, x0 = PLOT.x[b.plot] - PLOT.w / 2 + 0.2, wide = PLOT.w - 0.4, gx = K.gap[0] * thin, gz = K.gap[1] * thin, nx = Math.floor(wide / gx), S = 10;
    for (let s = 0; s < life; s += S) {
      const span = Math.min(S, life - s), nz = Math.max(1, Math.round(span * DAY / gz)), body = [], head = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const dd = s + (j + 0.5) / nz * span, t = dd / life, r = R(), H = track(K.h, t) * (0.88 + 0.24 * r), hh = track(K.hh, t), wd = b.c === 'maize' || b.c === 'jute' || b.c === 'til' || b.c === 'mustard' ? Math.pow(H, 0.75) * 0.95 + 0.06 : H, X = x0 + (i + 0.5) * gx + (R() - 0.5) * gx * 0.5 + (wide - nx * gx) / 2, Z = -(dd - s) * DAY + (R() - 0.5) * gz * 0.4, rot = [0, R() * 6.28, 0];
        const k = 0.86 + R() * 0.24; body.push({ p: [X, 0, Z], s: [wd, H, wd], r: rot, c: trackC(K.body, t, cc).clone().multiplyScalar(k) });
        if (hh > 0.02 && plantOf(b.c)[1]) head.push({ p: [X, 0, Z], s: [wd, H, wd].map((q) => q * (0.55 + 0.45 * hh)), r: rot, c: trackC(K.head, t, cc).clone().multiplyScalar(k + 0.05) });
      }
      const G = new Group(), mk = (list, w) => { if (!list.length) return null; const m = inst(plantOf(b.c)[w], mats[w], list, false); m.userData.w = w; G.add(m); return m; };
      chunks.push({ c: b.c, parts: [mk(body, 0), mk(head, 1)].filter(Boolean), far: false }); field.add(G); things.push({ d: b.a + s, o: G, reach: YEAR, chunk: chunks[chunks.length - 1] });
    }
    // straw stubble in the days after the cut
    if (b.c !== 'jute') { const l = []; for (let i = 0; i < (low ? 60 : 150); i++) l.push({ p: [x0 + R() * wide, 0.05, -R() * 11 * DAY - 0.1], s: [0.03, 0.1 + R() * 0.08, 0.03], r: [(R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5], c: tint('#cda656', 0.12, R) }); const st = new Group(); st.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), l, false)); field.add(st); things.push({ d: b.b, o: st, reach: 160 }); }
  }

  /* the path carries the months */
  B.months.forEach((m) => { const t = tex(512, 256, (c, W, H) => { c.fillStyle = '#6b1022'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 128px ${BODY}`; c.fillText(m.en, W / 2, H * 0.34); c.font = `700 84px ${BODY}`; c.fillText(m.bn, W / 2, H * 0.78); }); const p = new Mesh(new PlaneGeometry(2.1, 3.3), std('#ffffff', 0.8, 0, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; put(p, m.d + 5, 0, 0.012, 200); things[things.length - 1].sky = false; things[things.length - 1].low = true; });

  /* boards where a crop is cut, with people and sacks */
  const bk = (o) => bake(o, M.vc);
  B.blocks.forEach((b, i) => {
    const K = B.crops[b.c], sx = Math.sign(PLOT.x[b.plot]), inner = Math.abs(PLOT.x[b.plot]) < 5, tall = b.c === 'maize' || b.c === 'jute';
    if (K && K.t) { // only what the company sells gets a board
      const bd = new Group(), w = 2.3, h = 1.15, y = tall ? 1.7 : 1.55; const c = clothBoard([[K.en, 0.3, 0.34, 800], [K.bn, 0.63, 0.25, 700], [`${b.cutEn}`, 0.85, 0.13, 600]], w, h, '#fbf3d9', '#6b1022'); c.position.y = y; bd.add(c); const ps = new Group(); for (const s of [-1, 1]) ps.add(cyl(0.035, 0.045, y + h / 2 + 0.15, M.bamboo, s * (w / 2 + 0.03), (y + h / 2 + 0.15) / 2, 0, 7)); bd.add(bk(ps)); bd.rotation.y = -sx * 0.32; put(bd, b.b + 2, sx * (inner ? 2.85 : 7.3), 0, 170);
      const q = new Group(), a = folk(i % 4, 'cut', 0.55); a.position.set(-0.2, 0, 0); a.rotation.y = sx * 0.6; q.add(a); const s = sacks(M, 5, R); s.position.set(0.9, 0, 0.6); q.add(s); put(bk(q), b.b + 8, PLOT.x[b.plot] + sx * 0.7, 0, 150);
    }
    if (i % 2 === 0) { const a = folk((i + 1) % 4, 'sow', 0.25); a.rotation.y = 0.4 * -sx; put(bk(a), b.a + 2, PLOT.x[b.plot] - sx * 0.6, 0, 130); }
  });
  // somebody on the path, walking with you
  { const a = folk(1, 'carry'); const sh = new Group(); sh.add(cyl(0.34, 0.22, 0.2, M.bamboo, 0, 1.18, 0.42, 16)); const q = new Group(); q.add(a, sh); q.rotation.y = Math.PI; for (const d of [178, 330, 60]) put(bk(q.clone()), d, 0.5, 0, 150); }

  /* homesteads and betel-nut palms along the edge */
  const pal = Array.from({ length: 4 }, (_, i) => bake(areca(R, 3.5 + i * 0.45), M.vc)); for (let i = 0; i < 34; i++) { const p = pal[i % 4].clone(); p.rotation.y = R() * 6; put(p, (i * 10.7 + R() * 4) % YEAR, 12 + R() * 2, 0, 330); edge(); }
  // banana clumps on the left, low enough to leave the sky to the words
  const ban = Array.from({ length: 3 }, (_, i) => { const q = new Group(); for (let k = 0; k < 3; k++) { const h = 0.9 + R() * 0.5, x = (k - 1) * 0.7 + R() * 0.2, z = R() * 0.7; q.add(cyl(0.09, 0.13, h, std('#8aa04e', 0.7), x, h / 2, z, 8)); const b = new Plant(60 + i * 3 + k); for (let j = 0; j < 7; j++) b.leaf(0, 0, 0, j * 0.9 + R() * 0.4, 1.05 + R() * 0.35, 0.36, 0.95 - (j % 3) * 0.25, 1.15, 0.6, 1.05, 5); const l = new Mesh(b.done(), std('#5f9a35', 0.6, 0, { vertexColors: true, side: DoubleSide })); l.position.set(x, h, z); q.add(l); } return bake(q, M.vc); });
  for (let i = 0; i < 26; i++) { const p = ban[i % 3].clone(); p.rotation.y = R() * 6; put(p, (i * 14 + 4 + R() * 5) % YEAR, -12 - R() * 1.8, 0, 330); edge(); }
  const hs = ['#2f5f7a', '#7a1626', '#1f5b3a'].map((c) => bake(house(M, c), M.vc)); for (let i = 0; i < 9; i++) { const h = hs[i % 3].clone(); const s = i % 2 ? 1 : -1; h.rotation.y = -s * (1.571 - 0.35); h.scale.setScalar(0.82); put(h, 18 + i * 40, s * 12.75, 0, 330); edge(); }

  /* rain and cloud hang over their own weeks. Streaks follow the rain of each month. */
  const uRain = { value: 0 }, rainM = new LineBasicMaterial({ color: '#5f2a2c', transparent: true, opacity: 0.4, depthWrite: false }); rainM.onBeforeCompile = (s) => { s.uniforms.uRain = uRain; s.vertexShader = `uniform float uRain; attribute float aPh; attribute float aTop;\n${s.vertexShader}`.replace('#include <begin_vertex>', 'float ry = mod(aPh - uRain, 1.0) * 13.0; vec3 transformed = vec3(position.x + ry * 0.12, ry + aTop * 0.62, position.z);'); };
  const cloudM = std('#fff4d6', 1, 0, { vertexColors: true, emissive: '#fff0c8', emissiveIntensity: 0.42 }), blob = blobGeo(3, 0.35, 5, 0.72);
  const rains = []; B.months.forEach((m, i) => {
    const next = B.months[(i + 1) % 12].d || YEAR, days = (next - m.d + YEAR) % YEAR, mm = m.mm; if (mm < 60) return; const G = new Group(), N = Math.round(mm * (lite ? 0.9 : 2.0)), p = new Float32Array(N * 6), ph = new Float32Array(N * 2), tp = new Float32Array(N * 2);
    for (let k = 0; k < N; k++) { const x = (R() - 0.5) * 30, z = -R() * days * DAY, a = R(); p.set([x, 0, z, x, 0, z], k * 6); ph[k * 2] = ph[k * 2 + 1] = a; tp[k * 2 + 1] = 1; }
    const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(p, 3)); lg.setAttribute('aPh', new BufferAttribute(ph, 1)); lg.setAttribute('aTop', new BufferAttribute(tp, 1)); const ls = new LineSegments(lg, rainM); ls.frustumCulled = false; G.add(ls);
    const cl = [], n = Math.round(mm / 26); for (let k = 0; k < n; k++) { const s = 1.6 + R() * 1.9; cl.push({ p: [(R() - 0.5) * 30, 13.6 + R() * 2.4, -R() * days * DAY], s: [s * 1.7, s * 0.72, s * 1.4], r: [0, R() * 6, 0], c: tint(mm > 400 ? '#e6d9bd' : '#fff6df', 0.05, R) }); } G.add(inst(blob, cloudM, cl, false)); field.add(G); things.push({ d: m.d, o: G, reach: YEAR, sky: true }); rains.push(G);
  });

  /* today, as a dyed strip across the mat (seen from above) */
  const mark = box(EDGE * 2 + 2.4, 0.12, 0.42, M.maroon, 0, 0.35, 0); mark.visible = false; g.add(mark);

  /* placing: everything sits at its own day, in the year that starts just behind you */
  let land = true, pos = +el.dataset.day || 0, up = 0, lastP = null, lastU = null; const cam = { p: V(), q: null };
  const labels = el.querySelector('.tags'), hero = el.parentElement;
  function place(force) {
    if (!force && lastP === pos && lastU === up) return false; const from = pos - BACK; lastP = pos; lastU = up;
    field.position.z = pos * DAY; uZ.value = from * DAY + L / 2; ground.position.z = BACK * DAY - L / 2; fringe.position.z = BACK * DAY;
    for (const t of things) {
      const d = t.d + Math.ceil((from - t.d - (t.sky ? 31 : t.chunk ? 9 : 0)) / YEAR) * YEAR, a = d - pos; t.o.position.z = -d * DAY; const show = (a < t.reach || up > 0.02) && !((t.sky || t.low || (t.edge && !land)) && up > 0.6) && !(up < 0.02 && a * DAY > SEE - 8); t.o.visible = show;
      if (t.chunk && show) { const far = a > (low ? 22 : lite ? 30 : 40) || up > 0.3; if (far !== t.chunk.far) { t.chunk.far = far; t.chunk.parts.forEach((m) => { m.geometry = plantOf(t.chunk.c, far)[m.userData.w]; }); } t.chunk.parts.forEach((m) => { m.castShadow = a < 45 && up < 0.3; }); }
    }
    mark.visible = up > 0.4; mark.position.z = 0; return true;
  }
  place(true);

  const P0 = V(), P1 = V(), T0 = V(), T1 = V(), U1 = V(), qa = new Quaternion(), qb = new Quaternion(), mm = new Matrix4(), vv = V();
  let goal = 0, want = pos, wideX = 2.5;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.42, still: true, fov: 44, near: 0.3, far: 420, cast: 26, sun: [9, 13, 7], envI: 0.75, fog: [FOG, lite ? 28 : 40, SEE], refit: false,
    fit(camera, aspect, v) {
      land = aspect > 1.4; model.view = v; camera.fov = aspect < 0.8 ? 52 : 40; camera.aspect = aspect;
      // walking: the horizon sits a set share down the slot, so the words keep the sky
      P0.set(0, aspect < 0.8 ? 3.5 : 2.9, 3.2); const hz = +(el.dataset.horizon || 0.44), tan = Math.tan(MathUtils.degToRad(camera.fov / 2)); T0.set(0, P0.y - 10 * (1 - 2 * hz) * tan, P0.z - 10);
      const mid = BACK * DAY - L / 2; T1.set(0, 0, mid);
      if (land) { const dist = Math.max(L * 0.56 / (tan * aspect), 34 / tan * 0.72); P1.set(dist * 0.16, dist * 0.98, mid); T1.x = 1; U1.set(-1, 0, 0); } else { const dist = Math.max(L / (1.4 * tan), 2 * 42 / (1.7 * tan * aspect)), sh = 0.2 * tan * dist; P1.set(0, dist, mid - sh + 1); T1.set(0, 0, mid - sh); wideX = clamp(0.6 * 2 * tan * aspect * dist / (EDGE * 2), 1.5, 4); U1.set(0, 0, -1); }
      model.pose(camera);
    },
    pose(camera) {
      const k = up * up * (3 - 2 * up); mm.lookAt(P0, T0, UP); qa.setFromRotationMatrix(mm); mm.lookAt(P1, T1, U1); qb.setFromRotationMatrix(mm); camera.position.lerpVectors(P0, P1, k); camera.position.y += Math.sin(k * Math.PI) * 6; camera.quaternion.slerpQuaternions(qa, qb, k); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
    update(t, dt, v, still) {
      uTime.value = t; uRain.value = t * 1.25; rainM.opacity = still ? (hero.classList.contains('gone') ? 0.42 : 0.12) : ease(rainM.opacity, hero.classList.contains('gone') ? 0.42 : 0.12, dt, 2); want = +el.dataset.day; goal = +el.dataset.up || 0; const nu = still ? goal : ease(up, goal, dt, 2.6), moving = Math.abs(nu - goal) > 0.002; up = moving ? nu : goal; pos = want;
      if (place()) { model.dirty = up < 0.3; }
      if (model.clamp) v.rot *= 1 - up; v.scene.fog.near = lerp(lite ? 28 : 40, 260, up); v.scene.fog.far = lerp(SEE, 520, up); g.scale.x = land ? 1 : 1 + (wideX - 1) * up; model.pose(v.camera);
      if (labels) tags(v); return moving;
    },
  };
  // words for the view from above
  function tags(v) {
    const on = up > 0.75; labels.classList.toggle('on', on); if (!on) return; const from = pos - BACK, w = v.rect.width, h = v.rect.height;
    for (const n of labels.children) { const d0 = +n.dataset.d, a = +n.dataset.b - d0 || 0; let d = d0 + Math.ceil((from - d0) / YEAR) * YEAR; if (a && d - YEAR + a > from + 34) d -= YEAR; let e = d + a; d = Math.max(d, from); e = Math.min(e, from + YEAR); vv.set(land ? (n.className === 't' ? 17.4 : +n.dataset.x)   : wideX * (n.className === 't' ? 17.6 : n.className === 'm' ? -17 : +n.dataset.x), 0.4, -((d + e) / 2 - pos) * DAY).project(v.camera); const px = (vv.x * 0.5 + 0.5) * w, py = (-vv.y * 0.5 + 0.5) * h; n.style.transform = `translate(-50%,-50%) translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; n.hidden = a && (e - d) < (land ? 26 : 34); }
  }
  return model;
}
