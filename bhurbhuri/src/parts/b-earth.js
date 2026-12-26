/* ---------- earth: three tileable textures and one soil material ---------- */

// Tileable value noise on an n x n lattice.
function lattice(n, seed) {
  const R = rng(seed), t = new Float32Array(n * n); for (let i = 0; i < t.length; i++) t[i] = R();
  return (u, v) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, X = ((xi % n) + n) % n, Y = ((yi % n) + n) % n, X1 = (X + 1) % n, Y1 = (Y + 1) % n;
    const p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
    return lerp(lerp(t[Y * n + X], t[Y * n + X1], p), lerp(t[Y1 * n + X], t[Y1 * n + X1], p), q);
  };
}
const N8 = lattice(8, 3), N16 = lattice(16, 5), N32 = lattice(32, 7), N64 = lattice(64, 11);
const fbmT = (u, v) => N8(u, v) * 0.45 + N16(u, v) * 0.28 + N32(u, v) * 0.17 + N64(u, v) * 0.1;
const relief = (x, z) => fbmT(x * 0.37 + 0.2, z * 0.37 + 0.6);

/* One RGBA texture holds four grey maps, so the soil needs one lookup per scale:
   R crumbly earth, G weathered rock, B basalt, A slow noise for the edges between them. */
function earthTex(S) {
  const crumbs = (seed, n, r0, r1, gap) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), R = rng(seed);
    g.fillStyle = `rgb(${gap},${gap},${gap})`; g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, r = lerp(r0, r1, Math.pow(R(), 3)) * S / 512, k = 96 + R() * 90, m = 6 + Math.floor(R() * 4), a0 = R() * 6;
      const pts = Array.from({ length: m }, (_, j) => { const a = a0 + j / m * 6.283, q = r * (0.7 + R() * 0.5); return [Math.cos(a) * q, Math.sin(a) * q * 0.85]; });
      for (const ox of x < r * 1.3 ? [0, S] : x > S - r * 1.3 ? [0, -S] : [0]) for (const oy of y < r * 1.3 ? [0, S] : y > S - r * 1.3 ? [0, -S] : [0]) {
        const draw = (dx, dy, q, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo : g.moveTo).call(g, x + ox + dx + px * q, y + oy + dy + py * q)); g.fill(); };
        draw(r * 0.12, r * 0.2, 1.1, 'rgba(20,20,20,.55)'); draw(0, 0, 1, `rgb(${k},${k},${k})`); draw(-r * 0.14, -r * 0.2, 0.62, `rgba(255,255,255,${0.08 + R() * 0.12})`);
      }
    }
    return g.getImageData(0, 0, S, S).data;
  };
  const earth = crumbs(21, 5200, 2.2, 15, 58), murram = crumbs(33, 1500, 3, 30, 120);
  // basalt: cells with thin dark joints
  const R = rng(9), n = 6, pt = Array.from({ length: n * n }, () => [R(), R(), R()]), data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4, wob = (N32(u, v) - 0.5) * 0.35, cx = u * n + wob, cy = v * n + wob * 0.8, X = Math.floor(cx), Y = Math.floor(cy);
    let d1 = 9, d2 = 9, id = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = pt[(((Y + b) % n + n) % n) * n + ((X + a) % n + n) % n], dx = X + a + q[0] - cx, dy = (Y + b + q[1] - cy) * 1.25, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; id = q[2]; } else if (d < d2) d2 = d; }
    const f = fbmT(u, v);
    data[i] = earth[i] * (0.75 + 0.5 * f);
    data[i + 1] = murram[i] * (0.7 + 0.6 * f);
    data[i + 2] = (110 + id * 60 + (N64(u, v) - 0.5) * 60 + (0.5 - d1) * 40) * smooth(0.0, 0.1, d2 - d1);
    data[i + 3] = f * 255;
  }
  const t = new DataTexture(data, S, S, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// what the soil shader reads; the scene moves these
const soil = { uEarth: { value: null }, uRock: { value: 1.72 }, uWet: { value: 0.0 }, uDry: { value: 0 }, uLife: { value: 0.6 }, uBrew: { value: 0 }, uMud: { value: 0 } };

/* The soil is coloured by its real position: x or z along the face, y down. */
function soilMat(top) {
  const m = std('#ffffff', 0.95);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, soil);
    s.vertexShader = `varying vec3 vP; varying vec3 vNn;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNn = normal;');
    s.fragmentShader = `varying vec3 vP; varying vec3 vNn; uniform sampler2D uEarth; uniform float uRock, uWet, uDry, uLife, uBrew, uMud; vec3 gMix; float gWet;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        vec2 q = ${top ? 'vP.xz' : '(abs(vNn.x) > 0.6 ? vec2(vP.z + 3.1, vP.y) : vP.xy)'};
        vec4 a = texture2D(uEarth, q * 1.35), b = texture2D(uEarth, q * 0.42 + 0.31);
        float dep = -vP.y, n = b.a - 0.5;
        float rock = smoothstep(-0.02, 0.02, dep - uRock + n * 0.3);
        float mur = smoothstep(-0.05, 0.05, dep - uRock + 0.26 + n * 0.42 + (a.g - 0.5) * 0.12) * (1.0 - rock);
        float topS = 1.0 - smoothstep(0.2, 0.5, dep + n * 0.25);
        vec3 sub = mix(vec3(0.085, 0.062, 0.050), vec3(0.235, 0.178, 0.142), a.r);
        vec3 good = mix(vec3(0.030, 0.021, 0.017), vec3(0.150, 0.108, 0.085), a.r);
        vec3 tired = mix(vec3(0.15, 0.125, 0.105), vec3(0.33, 0.285, 0.24), a.r);
        vec3 c = mix(sub, mix(tired, good, uLife), topS);
        vec3 mu = mix(vec3(0.27, 0.165, 0.085), vec3(0.60, 0.42, 0.24), a.g);
        vec3 ba = mix(vec3(0.030, 0.034, 0.042), vec3(0.165, 0.178, 0.205), a.b);
        c = mix(c, mu, mur); c = mix(c, ba, rock);
        float drySkin = ${top ? 'uDry' : 'uDry * (1.0 - smoothstep(0.03, 0.2, dep + n * 0.12))'};
        c = mix(c, vec3(0.50, 0.43, 0.355) * (0.6 + a.r * 0.75), drySkin * 0.85 * (1.0 - rock));
        ${top ? `float ck = texture2D(uEarth, q * 0.62 + 0.17).b; c *= mix(1.0, smoothstep(0.02, 0.30, ck) * 0.8 + 0.2, uDry);
        c = mix(c, vec3(0.30, 0.20, 0.13) * (0.8 + 0.4 * a.a), uMud * 0.8);` : ''}
        gWet = (1.0 - smoothstep(-0.02, 0.03, dep - uWet + n * 0.16)) * step(0.004, uWet) * (1.0 - rock);
        c *= mix(vec3(1.0), vec3(0.50, 0.47, 0.47), gWet);
        c = mix(c, c * vec3(1.06, 1.05, 0.78) + vec3(0.018, 0.015, 0.0), gWet * uBrew);
        diffuseColor.rgb = c;
        gMix = mix(mix(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), mur), vec3(0.0, 0.0, 1.3), rock);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.95, 0.52, gWet); ${top ? 'roughnessFactor = mix(roughnessFactor, 0.12, uMud);' : ''}`)
      .replace('#include <normal_fragment_maps>', `
        { float e = 0.0018; vec2 Q = ${top ? 'vP.xz' : '(abs(vNn.x) > 0.6 ? vec2(vP.z + 3.1, vP.y) : vP.xy)'};
          vec4 aX = texture2D(uEarth, (Q + vec2(e, 0.0)) * 1.35), aY = texture2D(uEarth, (Q + vec2(0.0, e)) * 1.35), a0 = texture2D(uEarth, Q * 1.35);
          vec2 d = vec2(dot(aX.rgb - a0.rgb, gMix), dot(aY.rgb - a0.rgb, gMix)) / e * ${top ? 'mix(0.010, 0.002, uMud)' : '0.0095'};
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 qx = dFdx(Q), qy = dFdy(Q); vec3 Tn = px * qy.y - py * qx.y, Bn = -px * qy.x + py * qx.x;
          float sg = qx.x * qy.y - qy.x * qx.y; if (abs(sg) > 0.0) { Tn = normalize(Tn) * sign(sg); Bn = normalize(Bn) * sign(sg); normal = normalize(normal - Tn * clamp(d.x, -1.1, 1.1) - Bn * clamp(d.y, -1.1, 1.1)); } }`);
  };
  m.customProgramCacheKey = () => `soil${top ? 1 : 0}`;
  return m;
}

function earthBlock(g) {
  soil.uEarth.value = earthTex(low ? 256 : 512);
  const side = soilMat(false), topM = soilMat(true);
  // the four sides, slightly uneven
  const face = (w, seat) => {
    const f = new PlaneGeometry(w, H, 60, 66), p = f.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), e = smooth(0, 0.08, w / 2 - Math.abs(x)) * smooth(0, 0.06, H / 2 - Math.abs(y));
      p.setZ(i, (relief(x * 2.2 + w, y * 2.2) - 0.5) * 0.05 * e);
    }
    f.translate(0, -H / 2, 0); seat(f); f.computeVertexNormals(); return f;
  };
  const sides = mergeGeometries([
    face(W, (f) => f.translate(0, 0, FZ)), face(D, (f) => f.rotateY(Math.PI / 2).translate(FX, 0, 0)),
    face(W, (f) => f.rotateY(Math.PI).translate(0, 0, -FZ)), face(D, (f) => f.rotateY(-Math.PI / 2).translate(-FX, 0, 0)),
  ]);
  const s = new Mesh(sides, side); s.receiveShadow = true; g.add(s);
  const t = new PlaneGeometry(W, D, 84, 58); t.rotateX(-Math.PI / 2);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, topY(p.getX(i), p.getZ(i)));
  t.computeVertexNormals();
  const tm = new Mesh(t, topM); tm.receiveShadow = true; g.add(tm);
  // loose crumbs lying on top
  const R = rng(4), geo = new IcosahedronGeometry(1, 0), list = [];
  for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * (W - 0.05), z = (R() - 0.5) * (D - 0.05), r = 0.006 + Math.pow(R(), 4) * 0.022; list.push({ p: [x, topY(x, z) + r * 0.3, z], s: [r, r * 0.8, r], r: [R() * 6, R() * 6, 0], c: col('#5a463b').multiplyScalar(0.6 + R() * 0.6) }); }
  g.add(inst(geo, std('#ffffff', 1), list));
}
const topY = (x, z) => { const e = smooth(0, 0.07, FX - Math.abs(x)) * smooth(0, 0.07, FZ - Math.abs(z)); return ((relief(x * 1.9, z * 1.9) - 0.42) * 0.07 + (N16(x * 1.3 + 4, z * 1.3 + 4) - 0.5) * 0.018) * e; };

// list items: { p:[x,y,z], s:number|[x,y,z], r:[x,y,z], c:colour }
function inst(geo, mat, list, cast = true) {
  const m = new InstancedMesh(geo, mat, Math.max(1, list.length));
  list.forEach((it, i) => {
    tmp.position.set(...it.p); tmp.rotation.set(...(it.r || [0, 0, 0]));
    if (Array.isArray(it.s)) tmp.scale.set(...it.s); else tmp.scale.setScalar(it.s ?? 1);
    tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); if (it.c) m.setColorAt(i, it.c);
  });
  tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
  m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m;
}
