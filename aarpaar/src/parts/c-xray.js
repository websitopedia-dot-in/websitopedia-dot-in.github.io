/* ---------- X-rays: add up how far each ray travels inside each thing ---------- */

// A second scene that is never shown directly. Each closed shape is drawn with
// both faces and no depth test: a back face adds its distance from the camera,
// a front face takes it away, so what is left is the length of the ray inside.
class XRay {
  constructor(cam, ref) {
    this.scene = new Scene(); this.cam = cam; this.ref = { value: ref }; this.rt = null; this.mats = {};
  }
  // k: how strongly it stops X-rays, per unit of length. Negative carves a hole.
  mat(k) {
    return this.mats[k] ||= new ShaderMaterial({
      uniforms: { k: { value: k }, ref: this.ref },
      vertexShader: `centroid varying vec3 q; void main() { vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        p = modelViewMatrix * p; q = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'uniform float k, ref; centroid varying vec3 q; void main() { gl_FragColor = vec4((length(q) - ref) * (gl_FrontFacing ? -k : k), 0., 0., 1.); }',
      side: DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    });
  }
  add(geo, k, parent = this.scene) { const m = new Mesh(geo, this.mat(k)); m.frustumCulled = false; parent.add(m); return m; }
  shoot(renderer, w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (!this.rt) this.rt = new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, samples: low ? 0 : 4 });
    else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
    return this.rt.texture;
  }
}

// The film: clear black where rays got through, white where they were stopped,
// with the gentle sharpening a digital plate does.
const FILM = `
  uniform sampler2D map; uniform vec2 px; uniform float gain;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 film(vec2 uv) {
    float a = texture2D(map, uv).r;
    float b = (texture2D(map, uv + vec2(px.x, 0.)).r + texture2D(map, uv - vec2(px.x, 0.)).r + texture2D(map, uv + vec2(0., px.y)).r + texture2D(map, uv - vec2(0., px.y)).r) * 0.25;
    a = max(0., a + (a - b) * 0.9) * gain;
    float x = 1. - exp(-a);
    x = pow(x, 1.12) + (hash(floor(uv / px * 1.4)) - 0.5) * 0.022;
    return mix(vec3(0.016, 0.026, 0.066), vec3(0.93, 0.965, 1.), clamp(x, 0., 1.));
  }`;
function filmMat(extra = {}) {
  return new ShaderMaterial({
    uniforms: { map: { value: null }, px: { value: new Vector2(1 / 512, 1 / 512) }, gain: { value: 1 }, glow: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float glow; ${FILM} void main() { gl_FragColor = vec4(film(vUv) * glow, 1.); }`,
    ...extra,
  });
}
// Prints an X-ray into an ordinary canvas on the page.
let printer;
function print(renderer, x, w, h, gain, canvas2d) {
  const map = x.shoot(renderer, w, h);
  if (!printer) {
    printer = { scene: new Scene(), cam: new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 2), mat: filmMat({ depthTest: false }) };
    const q = new Mesh(new PlaneGeometry(1, 1), printer.mat); q.position.z = -1; printer.scene.add(q);
  }
  const u = printer.mat.uniforms; u.map.value = map; u.px.value.set(1 / w, 1 / h); u.gain.value = gain;
  const rt = new WebGLRenderTarget(w, h, { depthBuffer: false });
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(printer.scene, printer.cam);
  const buf = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  renderer.setRenderTarget(null); rt.dispose();
  canvas2d.width = w; canvas2d.height = h;
  const g = canvas2d.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  g.putImageData(im, 0, 0);
}

/* ---------- closed shapes ---------- */

// A closed, tapering tube along a curve. r(t) is the radius; the ends close to a point.
function sweep(pts, r, segs = 24, rad = 12, flat = 1) {
  const curve = new CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p)))), fr = curve.computeFrenetFrames(segs, false);
  const pos = [], idx = [], n = rad;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), end = i === 0 || i === segs, R = end ? 0 : r(t);
    for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, u = Math.cos(a) * R, w = Math.sin(a) * R * flat; pos.push(c.x + fr.normals[i].x * u + fr.binormals[i].x * w, c.y + fr.normals[i].y * u + fr.binormals[i].y * w, c.z + fr.normals[i].z * u + fr.binormals[i].z * w); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// distance to a capsule whose radius runs from ra to rb
function cap(px, py, pz, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = px - a[0], y = py - a[1], z = pz - a[2];
  const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(x - bx * t, y - by * t, z - bz * t) - (ra + (rb - ra) * t);
}
const ell = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c); };
// Naive surface nets: turns a distance function into one closed skin.
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function nets(f, lo, hi, n) {
  const span = [0, 1, 2].map((i) => hi[i] - lo[i]), h = Math.max(...span) / n, [X, Y, Z] = span.map((s) => Math.ceil(s / h) + 2);
  const val = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), at = (x, y, z) => x + X * (y + Y * z), pos = [], idx = [];
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) val[at(x, y, z)] = f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  const c = new Float32Array(8);
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    let inside = 0;
    for (let i = 0; i < 8; i++) { c[i] = val[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]; if (c[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (const [a, b] of EDGES) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; k++; }
    id[at(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + sx / k) * h, lo[1] + (y + sy / k) * h, lo[2] + (z + sz / k) * h);
  }
  const quad = (a, b, d, e, flip) => { if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
    const v = val[at(x, y, z)] < 0;
    if (v !== val[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !v);
    if (v !== val[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !v);
    if (v !== val[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !v);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- bones ---------- */

const BONE = 5.2; // per unit, where one unit is ten centimetres
// A long bone from a to b: thick walls, a hollow shaft, wider ends.
function longBone(x, parent, a, b, r0, rm, r1, bend = [0, 0, 0], k = BONE) {
  const A = V(...a), B = V(...b), mid = A.clone().lerp(B, 0.5).add(V(...bend));
  const prof = (t) => { const e0 = Math.pow(clamp(1 - t / 0.34, 0, 1), 1.6), e1 = Math.pow(clamp((t - 0.7) / 0.3, 0, 1), 1.5), round = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(t, 1 - t) / 0.075, 2)))); return (rm + (r0 - rm) * e0 + (r1 - rm) * e1) * (Math.min(t, 1 - t) < 0.075 ? round : 1); };
  x.add(sweep([A, mid, B], prof, 32, 14), k, parent);
  const i0 = A.clone().lerp(mid, 0.3), i1 = B.clone().lerp(mid, 0.3), ir = rm * 0.62;
  x.add(sweep([i0, mid, i1], (t) => ir * Math.min(1, Math.sin(t * Math.PI) * 2.2), 16, 10), -k * 0.72, parent);
  return prof;
}
