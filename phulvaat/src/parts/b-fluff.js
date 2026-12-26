/* ---------- cotton: a lump wrapped in thin shells, each with more gaps than the last ---------- */
const uTime = { value: 0 };
function lump(detail, amp = 0.16, f = 2.2, seed = 0) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * f + 9 + seed, y * f + 4, z * f + 7) - 0.5, m = noise(x * f * 2.3 + 3, y * f * 2.3 + seed, z * f * 2.3) - 0.5, k = 1 + amp * 2 * n + amp * 0.9 * m; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}
function shells(base, S) {
  const p = base.attributes.position, n = base.attributes.normal, N = p.count, I = base.index, P2 = new Float32Array(N * S * 3), N2 = new Float32Array(N * S * 3), A = new Float32Array(N * S), ix = new Uint32Array(I.count * S);
  const K = base.attributes.color, C2 = K && new Float32Array(N * S * 3); for (let s = 0; s < S; s++) { if (K) C2.set(K.array, s * N * 3); P2.set(p.array, s * N * 3); N2.set(n.array, s * N * 3); A.fill(S > 1 ? s / (S - 1) : 0, s * N, (s + 1) * N); for (let i = 0; i < I.count; i++) ix[s * I.count + i] = I.array[i] + s * N; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P2, 3)); g.setAttribute('normal', new BufferAttribute(N2, 3)); g.setAttribute('aS', new BufferAttribute(A, 1)); if (K) g.setAttribute('color', new BufferAttribute(C2, 3)); g.setIndex(new BufferAttribute(ix, 1)); g.userData.first = I.count; return g;
}
function cottonMat({ color = '#fffdf6', tint = false, len = 0.12, freq = 26, deep = 0.7, damp = null } = {}) {
  const m = std(color, 1, 0, { emissive: '#fff4ea', emissiveIntensity: 0.1, vertexColors: tint }); const u = { uLen: { value: len }, uFq: { value: freq }, uDeep: { value: deep }, uDamp: damp || { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS; varying vec3 vF; uniform float uLen, uFq, uTime, uDamp;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vS = aS; vF = position * uFq;
        #ifdef USE_INSTANCING
          vF += instanceMatrix[3].xyz * 7.3;
        #endif
        float L = uLen * (1. - uDamp * .75); transformed += objectNormal * aS * L; transformed.y -= aS * aS * L * .35; transformed.x += aS * aS * L * .3 * sin(uTime * 1.3 + position.y * 3.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vS; varying vec3 vF; uniform float uDeep, uDamp;
      float hs(vec3 p){ p = fract(p * .3183 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float q = vn(vF) * .45 + vn(vF * 2.7 + 5.) * .55; if (vS > .01 && q < .16 + vS * .6) discard;
        float o = clamp(vS * 1.5 + (q - .5) * .5 + .12, 0., 1.); diffuseColor.rgb *= mix(mix(vec3(1.), vec3(.86,.8,.92), .8) * uDeep, vec3(1.06), o); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66,.7,.74), uDamp);`);
  };
  m.customProgramCacheKey = () => `cotton${tint}`; return m;
}
// the shadow only needs the solid middle, not every shell
const calm = (o) => { const g = o.geometry; o.onBeforeShadow = () => g.setDrawRange(0, g.userData.first); o.onAfterShadow = () => g.setDrawRange(0, Infinity); o.castShadow = o.receiveShadow = true; return o; };
const fluff = (base, S, mat, parent) => { const o = calm(new Mesh(shells(base, S), mat)); parent.add(o); return o; };
const fluffs = (base, S, mat, n, parent) => { const o = calm(new InstancedMesh(shells(base, S), mat, n)); o.frustumCulled = false; parent.add(o); return o; };

// five locks of cotton, as they sit in an open boll
function locks(detail, n = 5) {
  const list = []; for (let k = 0; k < n; k++) { const a = k / n * PI * 2 + 0.3, g = lump(detail, 0.2, 2.1, k * 3.7); at(g, 0, 0, 0, 0, 0, 0, [0.5, 0.74, 0.4]); at(g, 0.6, 0.1, 0, 0, 0, -0.55); g.computeVertexNormals();
    // darker where one lock meets the next, and underneath
    { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = smooth(0.5, 1.15, Math.abs(Math.atan2(z, Math.max(0.08, x))) / (PI / n)), v = 1 - 0.5 * d - 0.22 * smooth(-0.1, -0.7, y); c[i * 3] = Math.pow(v, 0.8); c[i * 3 + 1] = v; c[i * 3 + 2] = Math.pow(v, 0.82); } g.setAttribute('color', new BufferAttribute(c, 3)); }
    at(g, 0, 0, 0, 0, -a, 0); list.push(g); }
  const c = lump(Math.max(2, detail >> 1), 0.12, 2, 5); at(c, 0, 0.36, 0, 0, 0, 0, [0.4, 0.4, 0.4]); c.computeVertexNormals(); paint(c, '#cfc4c8'); list.push(c); return mergeGeometries(list);
}
// loose fibres that stick out of the edge
function hairs(base, n, L, seed = 3) {
  const R = rng(seed), p = base.attributes.position, m = base.attributes.normal, out = []; for (let i = 0; i < n; i++) { const j = Math.floor(R() * p.count); let q = V(p.getX(j), p.getY(j), p.getZ(j)), d = V(m.getX(j), m.getY(j), m.getZ(j)).add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.5)).normalize(); const c = V(R() - 0.5, R() - 0.7, R() - 0.5).multiplyScalar(0.9), l = L * (0.4 + R()); for (let s = 0; s < 6; s++) { const r = q.clone().addScaledVector(d, l / 6); out.push(q.x, q.y, q.z, r.x, r.y, r.z); q = r; d.addScaledVector(c, 0.45).normalize(); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); return new LineSegments(g, new LineBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.5 }));
}
