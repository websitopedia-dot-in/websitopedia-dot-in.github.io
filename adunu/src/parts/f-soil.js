
/* ---------- clock two: one day in the soil ---------- */

/* Moisture near the roots, in per cent, at hour h. The drip runs from 6:00 to
   6:40 and again at 16:30 for 20 minutes. Between them the plant drinks. */
const MOIST = [[0, 21.5], [6, 19], [6.7, 31], [8, 30], [10, 27.5], [12, 24], [14, 20.5], [16.5, 18], [16.9, 25], [18, 24.4], [20, 23.8], [24, 23]];
ADUNU.moist = (h) => track(MOIST, h);
function soilView(M, el) {
  const g = new Group(), R = rng(5), W = 9, Dp = 4.2, H = 4.6;
  const uW = { value: 0.5 }, uR = { value: 1.2 }, uH = { value: 0 };
  const grit = canvasNoise(256, 95, 255, 11, 13); grit.repeat.set(1, 1);
  // the cut face: layers of soil, with the wet bulb under the dripper
  const face = std('#ffffff', 0.98, 0, { map: grit });
  face.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uWt: uW, uRd: uR }); s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = (modelMatrix * vec4(position, 1.0)).xyz;').replace('vL = (modelMatrix', 'vL = (mat4(1.0)'); s.fragmentShader = `uniform float uWt, uRd; varying vec3 vL;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n` + s.fragmentShader.replace('#include <map_fragment>', `
    { vec2 p = vec2(vL.x + vL.z * 0.8, vL.y); float n = ns(p * 5.0) * 0.5 + ns(p * 13.0) * 0.3 + ns(p * 31.0) * 0.2, e = (ns(vec2(p.x * 1.1, 3.0)) - 0.5) * 0.45;
      vec3 top = vec3(0.44, 0.19, 0.085), mid = vec3(0.62, 0.27, 0.11), low = vec3(0.60, 0.36, 0.17);
      vec3 c = mix(top, mid, smoothstep(-0.95 + e, -1.35 + e, p.y)); c = mix(c, low, smoothstep(-2.75 + e, -3.3 + e, p.y));
      float peb = smoothstep(0.76, 0.84, ns(p * vec2(6.5, 9.0) + 11.0)) * smoothstep(-2.4, -3.4, p.y); c = mix(c, vec3(0.70, 0.50, 0.30), peb * 0.6);
      c *= 0.55 + 0.75 * n;
      vec2 q = vec2(vL.x + 0.12, (vL.y + 0.12) * 0.78); float d = length(q) + (ns(p * 2.6) - 0.5) * 0.42 + (ns(p * 9.0) - 0.5) * 0.12;
      float wet = smoothstep(uRd + 0.16, uRd - 0.2, d) * smoothstep(4.3, 3.0, abs(vL.x));
      float rim = smoothstep(0.16, 0.0, abs(d - uRd)) * 0.5;
      c *= mix(vec3(1.0), vec3(0.17, 0.19, 0.27), wet * (0.35 + 0.65 * uWt)); c *= 1.0 - rim * uWt * 0.2;
      diffuseColor.rgb *= c; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.95;'); };
  const blk = new Mesh(new BoxGeometry(W, H, Dp, 1, 1, 1), face); blk.geometry.translate(0, -H / 2 - 0.02, 0); g.add(blk);
  const topM = std('#a65a35', 1, 0, { map: canvasNoise(256, 150, 255, 12, 7) }), bed = (() => { const p = new PlaneGeometry(W, Dp, 60, 24); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, 0.26 * smooth(2.6, 1.7, Math.abs(x)) + (fbm(x * 3, z * 3) - 0.5) * 0.06 - (Math.abs(z) > Dp / 2 - 0.01 || Math.abs(x) > W / 2 - 0.01 ? 0 : 0)); } p.computeVertexNormals(); return new Mesh(p, topM); })(); bed.receiveShadow = true; g.add(bed);
  const lip = new Shape(); lip.moveTo(-W / 2, -0.05); for (let i = 0; i <= 60; i++) { const x = -W / 2 + W * i / 60; lip.lineTo(x, 0.26 * smooth(2.6, 1.7, Math.abs(x)) + (fbm(x * 3, Dp / 2 * 3) - 0.5) * 0.06); } lip.lineTo(W / 2, -0.05); const lm = new Mesh(new ShapeGeometry(lip), face); lm.position.z = Dp / 2; g.add(lm);
  // mulch film turned back at the front so the dripper shows
  const film = (() => { const p = new PlaneGeometry(4.5, 2.7, 40, 14); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), f = smooth(0.75, 1.35, z); a.setY(i, 0.305 * smooth(2.65, 1.7, Math.abs(x)) + 0.02 + f * f * 0.32 + (fbm(x * 4, z * 4) - 0.5) * 0.035); a.setZ(i, z - f * f * 0.35); } p.computeVertexNormals(); return new Mesh(p, std('#cdd3d4', 0.28, 0.5, { side: DoubleSide })); })(); film.position.z = -0.72; film.castShadow = film.receiveShadow = true; g.add(film);
  // the drip line and its dripper
  const line = cyl(0.075, 0.075, W + 0.6, M.black, 0, 0.37, 1.45, 14); line.rotation.z = Math.PI / 2; g.add(line); g.add(cyl(0.11, 0.11, 0.3, M.net, -0.12, 0.37, 1.45, 16).rotateZ(Math.PI / 2)); for (const x of [-3.4, 3.2]) g.add(cyl(0.11, 0.11, 0.3, M.net, x, 0.37, 1.45, 16).rotateZ(Math.PI / 2));
  const dropM = std('#bfe6f4', 0.05, 0, { transparent: true, opacity: 0.9, emissive: '#7fc4de', emissiveIntensity: 0.25 }), drops = [0, 1, 2].map(() => { const b = ball(0.05, dropM, -0.12, 0, 1.62, 12); b.scale.y = 1.4; g.add(b); return b; });
  const pool = new Mesh(CircleGeo(0.34), std('#5b2f1c', 0.12, 0, { transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(-0.12, 0.262, 1.68); pool.scale.y = 0.6; g.add(pool);
  // the plant: two crops, chosen by the calendar
  const mkP = (kind, x, z, s) => { const c = CROPS[kind], q = crop(kind, [{ x: 0, z: 0, ord: 0 }], { ...c, fruit: c.fruit(), n: c.n + (kind === 'tomato' ? 7 : 3) }); q.g.position.set(x, 0.28, z); q.g.scale.setScalar(s); g.add(q.g); return q; };
  const tom = [mkP('tomato', 0.1, 0.5, 2.0), mkP('tomato', -3.1, -0.2, 1.9), mkP('tomato', 3.2, -0.1, 1.9)], cap = [mkP('capsicum', 0.1, 0.5, 2.7), mkP('capsicum', -2.6, -0.1, 2.5), mkP('capsicum', 2.8, 0.0, 2.5)];
  // roots on the cut face, drawn as they grow
  const rootM = std('#efdcb8', 0.8), tw = [], grow = (p, a, len, r, depth, t0) => { const pts = [p.clone()]; let q = p.clone(), an = a; const n = 7; for (let i = 0; i < n; i++) { an += (R() - 0.5) * 0.55; an = lerp(an, 0, 0.06); q = q.clone().add(V(Math.sin(an) * len / n, -Math.cos(an) * len / n, (R() - 0.35) * 0.02)); pts.push(q); } const G = new TubeGeometry(new CatmullRomCurve3(pts), n * 3, r, 5); const ps = G.attributes.position; for (let i = 0; i < ps.count; i++) { const ring = Math.floor(i / 6) / (n * 3), c = pts[Math.min(n, Math.round(ring * n))]; ps.setXYZ(i, lerp(ps.getX(i), c.x, ring * 0.0), ps.getY(i), Math.max(ps.getZ(i), Dp / 2 + 0.005)); } const m = new Mesh(G, rootM); g.add(m); const dur = 0.16 + 0.1 * (3 - depth); tw.push({ m, t0, t1: Math.min(1, t0 + dur), n: G.index.count }); if (depth > 0) for (let i = 2; i <= n; i += depth > 1 ? 1 : 2) { const s = R() < 0.5 ? -1 : 1; grow(pts[i], an + s * (0.6 + R() * 0.6), len * (0.34 + R() * 0.24), r * 0.6, depth - 1, lerp(t0, t0 + dur, i / n)); } };
  const zf = Dp / 2 + 0.02; grow(V(0.1, 0.24, zf), 0.05, 2.9, 0.036, 2, 0); for (const [a, l] of [[-0.75, 2.2], [0.7, 2.3], [-1.15, 1.8], [1.2, 1.9], [-0.35, 2.4], [0.38, 2.3]]) grow(V(0.1 + a * 0.05, 0.2, zf), a, l, 0.026, 2, 0.02 + R() * 0.12);
  // the sensor: a white probe pushed into the root zone
  const sen = new Group(); sen.add(cyl(0.1, 0.1, 2.6, M.white, 0, 0.35, 0, 18), cyl(0.1, 0.01, 0.24, M.steel, 0, -1.07, 0, 18), box(0.62, 0.82, 0.3, M.white, 0, 1.9, 0)); for (const y of [-0.2, -0.75]) sen.add(cyl(0.106, 0.106, 0.16, M.net, 0, y, 0, 18)); const pn = box(1.05, 0.05, 0.75, M.panel, 0, 2.5, 0); pn.rotation.x = 0.45; sen.add(pn); const scr = document.createElement('canvas'); scr.width = 256; scr.height = 256; const sct = new CanvasTexture(scr); sct.colorSpace = SRGBColorSpace; const sm = new Mesh(new PlaneGeometry(0.5, 0.5), new MeshBasicMaterial({ map: sct, toneMapped: false })); sm.position.set(0, 1.98, 0.156); sen.add(sm); sen.position.set(1.52, 0.1, Dp / 2 - 0.02); shade(sen); g.add(sen);
  let shownV = ''; const write = (m) => { const s = String(Math.round(m)); if (s === shownV) return; shownV = s; const c = scr.getContext('2d'); c.fillStyle = m < 20 ? '#d8310f' : '#0b3b2d'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `150px ${FACE}`; c.fillText(s, 128, 128); c.font = `600 34px ${BODY}`; c.fillText('% water', 128, 218); sct.needsUpdate = true; };
  // an earthworm, because good soil has one
  const wm = new Mesh(new TubeGeometry(new CatmullRomCurve3([V(-2.6, -1.05, zf), V(-2.42, -0.95, zf), V(-2.2, -1.08, zf), V(-1.98, -0.98, zf), V(-1.8, -1.1, zf)]), 24, 0.05, 8), std('#d98a78', 0.4)); g.add(wm);
  shade(blk); const sun = haloSprite('#ffe9a8', 1); sun.scale.setScalar(3.4); g.add(sun); let seen = '';
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.4, still: true, cast: 9, fov: 24, far: 90, envI: 0.6,
    fit(cam, aspect, v) { const nar = v.rect.width < 760 && aspect > 1.1, t = Math.tan(MathUtils.degToRad(12)), d = Math.max((nar ? 4.35 : 5.25) / t, 4.9 / (t * aspect)); cam.fov = 24; cam.aspect = aspect; cam.position.set(0, 0.1 + d * 0.2, d * 0.98); cam.lookAt(0, nar ? 0.45 : -0.1, 0); cam.updateProjectionMatrix(); },
    update(t, dt, v, reduce) {
      const d = +el.dataset.day || 0, h = +el.dataset.hour || 6, k = d + '|' + h; uTime.value = reduce ? 0 : t;
      if (k !== seen) {
        seen = k; model.dirty = true; const a = tomatoAt(d), b = pepperAt(d), useT = d < PLAN.clear1[1], s = useT ? a : b, live = s.planted > 0 && s.cleared < 1; tom.forEach((q) => { q.set(a); q.g.visible = useT && live; }); cap.forEach((q) => { q.set(b); q.g.visible = !useT && live; });
        const rg = live ? clamp((s.size - 0.1) / 0.9, 0.04, 1) : 0; tw.forEach((o) => { const f = seg01(rg, o.t0, o.t1); o.m.visible = f > 0; o.m.geometry.setDrawRange(0, Math.floor(o.n * f / 30) * 30); });
        const m = ADUNU.moist(h), since = h < 6 ? 13 : h < 16.5 ? h - 6 : h - 16.5, sp = h >= 16.5 ? 1.35 : 1; uR.value = h < 6 ? 1.55 : 0.2 + 2.1 * Math.min(1, Math.pow(Math.min(since, 6) / 3.4, 0.45)) * (h >= 16.5 ? 1 : 1) + (sp - 1) * 0.6; uW.value = clamp((m - 15) / 15, 0.12, 1); write(m); topM.color.set('#a65a35');
        const on = (h >= 6 && h <= 6.7) || (h >= 16.5 && h <= 16.9); model.on = on; pool.visible = on || (since < 1.2 && h > 6);
        const u = (h - 5.5) / 13, up = Math.sin(clamp(u, 0, 1) * Math.PI); v.key.position.set(lerp(-13, 13, clamp(u, 0, 1)), 1.6 + up * 11, 7); v.key.intensity = 0.25 + 2.3 * smooth(0, 0.5, up); v.key.color.set('#ffb877').lerp(new Color('#fff4e2'), smooth(0.1, 0.65, up)); v.hemi.intensity = 0.5 + 0.55 * up; v.scene.environmentIntensity = 0.3 + 0.4 * up; sun.visible = u > 0 && u < 1; sun.position.set(lerp(-3.9, 3.9, u), 1.6 + up * 2.6, -3);
      }
      drops.forEach((b, i) => { b.visible = !!model.on; const f = reduce ? 0.3 + i * 0.3 : (t * 1.5 + i / 3) % 1; b.position.y = 0.5 - f * f * 0.26; b.position.z = 1.56 + f * 0.1; b.scale.setScalar(0.5 + 0.5 * f); });
      if (!reduce) wm.position.x = Math.sin(t * 0.5) * 0.06;
      return false;
    },
  };
  return model;
}

/* ---------- clock three: two weeks of a leaf disease, three futures ---------- */

const NX = 10, NZ = 6, SICK = (() => { const R = rng(77), l = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const dx = i - 2.2, dz = j - 3.1, wind = 1 - 0.32 * Math.max(0, dx / (Math.hypot(dx, dz) + 0.01)); l.push({ i, j, t: Math.max(0, Math.hypot(dx, dz * 1.15) * 2.5 * wind + (R() - 0.35) * 1.9) }); } l[3 * NX + 2].t = 0; return l; })();
// what one plant looks like on day d when somebody looks on day `visit`
const sickOf = (p, d, visit) => { if (p.t > visit + 0.5) return { s: 0, gone: 0 }; const cut = Math.min(d, visit + 0.6), s = clamp((cut - p.t) / 4.2, 0, 1); return { s, gone: d >= visit ? smooth(visit, visit + 1.2, d) : 0 }; };
ADUNU.lost = (d, visit) => SICK.reduce((n, p) => { const q = sickOf(p, d, visit); return n + (q.gone > 0.5 || q.s > 0.12 ? 1 : 0); }, 0);
ADUNU.plants = NX * NZ;
function spotView(M, el) {
  const g = new Group(), R = rng(3), sx = 1.02, sz = 1.32; const soil = new Mesh(new PlaneGeometry(40, 30), std('#a65f3c', 1, 0, { map: (() => { const t = canvasNoise(256, 130, 255, 12, 17); t.repeat.set(7, 5); return t; })() })); soil.rotation.x = -Math.PI / 2; soil.receiveShadow = true; g.add(soil);
  const rs = new Shape(); rs.moveTo(-0.5, 0); rs.quadraticCurveTo(-0.2, 0.2, 0, 0.21); rs.quadraticCurveTo(0.2, 0.2, 0.5, 0); const rm = std('#b06a44', 1, 0, { map: canvasNoise(128, 140, 255, 6, 4) }); for (let j = -6; j <= NZ + 1; j++) { const b = new Mesh(new ExtrudeGeometry(rs, { depth: 40, bevelEnabled: false }), rm); b.rotation.y = Math.PI / 2; b.position.set(-20, 0, (j - (NZ - 1) / 2) * sz); b.receiveShadow = true; g.add(b); const l = cyl(0.025, 0.025, 40, M.black, 0, 0.21, (j - (NZ - 1) / 2) * sz + 0.14, 6); l.rotation.z = Math.PI / 2; g.add(l); }
  const mat = std('#ffffff', 0.62, 0, { vertexColors: true, side: DoubleSide }), at = SICK.map((p) => ({ p: [(p.i - (NX - 1) / 2) * sx + (R() - 0.5) * 0.08, 0.17, (p.j - (NZ - 1) / 2) * sz + (R() - 0.5) * 0.08], ry: R() * 6.28, s: 0.95 + R() * 0.18 }));
  // leaves turn from green to yellow to brown, the lowest first
  const geo = plantOf('sick').clone(), sick = new Float32Array(at.length); geo.setAttribute('aS', new InstancedBufferAttribute(sick, 1)); const wind = uTime, vert = (s) => { s.uniforms.uTime = wind; s.vertexShader = 'attribute float aS; uniform float uTime; varying float vS; varying float vH; varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; vS = aS; vH = position.y / 0.95; vP = position; float dr = smoothstep(0.35, 1.0, aS); transformed.y *= 1.0 - dr * 0.4; transformed.xz *= 1.0 - dr * 0.18; transformed.y -= dr * 0.22 * dot(position.xz, position.xz) * 2.0; transformed.xz += sin(uTime * 1.5 + instanceMatrix[3].x + instanceMatrix[3].z) * 0.018 * position.y;`); };
  mat.onBeforeCompile = (s) => { vert(s); s.fragmentShader = 'varying float vS; varying float vH; varying vec3 vP;\nfloat hh3(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float lum = diffuseColor.r; vec3 ok = mix(vec3(0.035, 0.13, 0.025), vec3(0.17, 0.42, 0.06), clamp(vH * 0.8 + 0.1, 0.0, 1.0));
      float k = clamp(vS * 1.9 - vH * 0.9, 0.0, 1.0); vec3 c = mix(ok, vec3(0.80, 0.62, 0.05), smoothstep(0.0, 0.5, k)); c = mix(c, vec3(0.26, 0.12, 0.04), smoothstep(0.55, 1.0, k));
      float sp = step(1.0 - 0.34 * smoothstep(0.02, 0.4, vS), hh3(floor(vP * 26.0))); c = mix(c, vec3(0.17, 0.07, 0.03), sp * 0.8); diffuseColor.rgb = c * lum; }`); };
  mat.customProgramCacheKey = () => 'sick'; const pl = inst(geo, mat, at.map((o) => ({ p: o.p, s: o.s, r: [0, o.ry, 0] }))); const dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }); dm.onBeforeCompile = vert; dm.customProgramCacheKey = () => 'sickd'; pl.customDepthMaterial = dm; g.add(pl);
  const pods = [], rp = rng(12); at.forEach((o) => hang(rp, low ? 4 : 8, 0.43, 0.4, 0.8).forEach((q) => pods.push({ b: o, q, r: rp() }))); const podM = inst(chilliGeo(), std('#ffffff', 0.28), pods.map((o) => ({ p: [0, 0, 0], s: 1, c: '#ffffff' })), false); g.add(podM);
  const edge = growInst(plantOf('chilli'), growMat(leafMat(), {}), (() => { const l = [], q = rng(8); for (let j = -6; j <= NZ + 1; j++) for (let i = -8; i < NX + 8; i++) if (i < 0 || i >= NX || j < 0 || j >= NZ) l.push({ p: [(i - (NX - 1) / 2) * sx, 0.17, (j - (NZ - 1) / 2) * sz], ry: q() * 6, r: q(), s: 0.95 + q() * 0.15 }); return l; })()); g.add(edge);
  // where a sick plant was pulled out, a small flag
  const holes = inst(new CircleGeometry(0.34, 20), std('#4d2616', 1), at.map((o) => ({ p: o.p, s: 1 })), false), flagP = inst(new CylinderGeometry(0.014, 0.014, 0.62, 5), M.bamboo, at.map((o) => ({ p: o.p, s: 1 }))), fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.27, -0.09, 0, 0, -0.19, 0]), 3)); fg.computeVertexNormals(); const flags = inst(fg, std('#d8310f', 0.7, 0, { side: DoubleSide }), at.map((o) => ({ p: o.p, s: 1 }))); g.add(holes, flagP, flags);
  const adv = person(ADVISER), pad = box(0.2, 0.28, 0.02, M.white, 0.02, 1.13, 0.33); pad.rotation.x = -0.9; adv.g.add(pad); adv.set(POSE.write); g.add(shade(adv.g)); const fm = person(FOLK[1]); fm.set(POSE.phone); g.add(shade(fm.g));
  let seen = ''; const m4 = tmp;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.35, still: true, cast: 9, sun: [-6, 9, 4], fov: 26, far: 90, envI: 0.55,
    fit(cam, aspect, v) { const t = Math.tan(MathUtils.degToRad(13)), d = Math.max(4.0 / t, 5.35 / (t * aspect)); cam.fov = 26; cam.aspect = aspect; const e = MathUtils.degToRad(aspect < 1 ? 48 : 38); cam.position.set(0, d * Math.sin(e), d * Math.cos(e)); cam.lookAt(0, 0.25, 0.1); cam.updateProjectionMatrix(); const c = new Color(getComputedStyle(el).getPropertyValue('--soil').trim() || '#c98a5f'); v.scene.fog = null; v.scene.background = c; },
    update(t, dt, v, reduce) {
      const d = +el.dataset.d || 0, vis = +(el.dataset.visit ?? 99), k = d + '|' + vis; uTime.value = reduce ? 0 : t;
      if (k !== seen) {
        seen = k; model.dirty = true; SICK.forEach((p, i) => { const q = sickOf(p, d, vis), o = at[i], up = 1 - q.gone; sick[i] = q.s; m4.position.set(o.p[0], o.p[1] + q.gone * 0.5, o.p[2]); m4.rotation.set(q.gone * 0.9, o.ry, 0); m4.scale.setScalar(tiny(o.s * up)); m4.updateMatrix(); pl.setMatrixAt(i, m4.matrix); const f = q.gone; m4.rotation.set(-Math.PI / 2, 0, 0); m4.position.set(o.p[0], 0.225, o.p[2]); m4.scale.setScalar(tiny(f)); m4.updateMatrix(); holes.setMatrixAt(i, m4.matrix); m4.rotation.set(0, 0, 0); m4.position.set(o.p[0], 0.2 + 0.3 * f, o.p[2]); m4.scale.setScalar(tiny(f)); m4.updateMatrix(); flagP.setMatrixAt(i, m4.matrix); m4.position.y = 0.2 + 0.6 * f; m4.updateMatrix(); flags.setMatrixAt(i, m4.matrix); });
        const c = new Color(); pods.forEach((o, i) => { const idx = at.indexOf(o.b), q = sickOf(SICK[idx], d, vis), dr = smooth(0.35, 1, q.s), s = (1 - q.gone) * (1 - 0.8 * smooth(0.55, 0.95, q.s) * (o.r < 0.8 ? 1 : 0)); m4.rotation.set(0, i, 0); m4.position.set(o.b.p[0] + o.q[0], o.b.p[1] + o.q[1] * (1 - dr * 0.45), o.b.p[2] + o.q[2]); m4.scale.setScalar(tiny(s * 1.15)); m4.updateMatrix(); podM.setMatrixAt(i, m4.matrix); podM.setColorAt(i, c.set(o.r < 0.45 ? '#c9190b' : o.r < 0.6 ? '#b85a1c' : '#3f8a2a')); });
        m4.rotation.set(0, 0, 0); m4.scale.setScalar(1); geo.attributes.aS.needsUpdate = true; [pl, holes, flagP, flags, podM].forEach((q) => { q.instanceMatrix.needsUpdate = true; }); podM.instanceColor.needsUpdate = true; pl.geometry.attributes.aS.needsUpdate = true;
        const on = vis < 20 && d >= vis - 0.6 && d <= vis + 2.4; adv.g.visible = fm.g.visible = on; if (on) { const x = (2.2 - (NX - 1) / 2) * sx, z = (3 - (NZ - 1) / 2) * sz; adv.g.position.set(x + 0.62 + clamp(d - vis, 0, 2) * 0.7, 0, z + 0.62); adv.g.rotation.y = -2.2; fm.g.position.set(x - 0.75 + clamp(d - vis, 0, 2) * 0.7, 0, z + 0.7); fm.g.rotation.y = 1.9; }
      }
      return false;
    },
  };
  return model;
}
