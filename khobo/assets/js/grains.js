/* Khobo: one lot of grains that builds every picture on the page. Plain WebGL2, no library.
   Places are in page pixels: x to the right, y up (so -y is "down the page"), z towards the reader.
   Each [data-s] slot on the page is a stage. A grain belongs to one stage at a time; scrolling hands it to the next. */
(() => {
const N = 9000, doc = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, q = location.search;
const lite = /lite/.test(q) || (navigator.hardwareConcurrency || 8) <= 4 && innerWidth < 900 && (navigator.deviceMemory || 4) <= 3;
const M = lite ? 6500 : N, FAT = lite ? 1.32 : 1;
const CROP = 0, BAJ = 1, YEL = 2, CHAFF = 12;
//             wheat    bajra    yellow   straw    dark     cream    brown    jute     green    awn      stem     tie      chaff    steel    white    eye      red
const COL = [0xe0a03a, 0x8f8d78, 0xf6cb3c, 0xe3c386, 0x2a1712, 0xf7e6c2, 0xa35a26, 0xc79a5c, 0x5f9a35, 0xf0cf7a, 0xb9b45a, 0xd8432b, 0xf3e3b4, 0xa9b0b5, 0xfffaf0, 0xffb400, 0xd63a22, 0x180d0a].map(h => [h >> 16, h >> 8 & 255, h & 255]);
const VAR = [.16, .16, .1, .12, .1, .06, .16, .1, .16, .1, .14, .05, .06, .06, .02, .05, .08, 0];
const WID = [.5, .74, .74, .5, .5, .5, .5, .5, .2, .035, .1, .3, .55, .6, .55, .85, .5, .85], THK = [.44, .7, .7, .3, .44, .44, .44, .44, .1, .035, .1, .3, .12, .5, .5, .8, .44, .6];
const TYP = [255, 90, 90, 200, 120, 200, 200, 140, 0, 0, 0, 0, 0, 0, 0, 0, 160, 0];
const F = n => new Float32Array(n), rnd = (() => { let s = 1234567; return () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; })();
const jit = F(N), jit2 = F(N), jit3 = F(N); for (let i = 0; i < N; i++) { jit[i] = rnd(); jit2[i] = rnd(); jit3[i] = rnd(); }

/* ---------- pictures ---------- */
const blank = (ext) => ({ ext, p: F(N * 3), q: F(N * 4), s: F(N * 3), k: new Uint8Array(N), l: new Uint8Array(N * 2).fill(255) });
function quat(o, i, dx, dy, dz, nx, ny, nz) { // y along the grain, z out of the picture's skin
  let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let d = dx * nx + dy * ny + dz * nz; nx -= d * dx; ny -= d * dy; nz -= d * dz; l = Math.hypot(nx, ny, nz);
  if (l < 1e-4) { nx = dy; ny = -dx; nz = .01; d = dx * nx + dy * ny + dz * nz; nx -= d * dx; ny -= d * dy; nz -= d * dz; l = Math.hypot(nx, ny, nz) || 1; } nx /= l; ny /= l; nz /= l;
  const sx = dy * nz - dz * ny, sy = dz * nx - dx * nz, sz = dx * ny - dy * nx, tr = sx + dy + nz; let x, y, z, w, s;
  if (tr > 0) { s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (dz - ny) / s; y = (nx - sz) / s; z = (sy - dx) / s; }
  else if (sx > dy && sx > nz) { s = Math.sqrt(1 + sx - dy - nz) * 2; w = (dz - ny) / s; x = s / 4; y = (dx + sy) / s; z = (nx + sz) / s; }
  else if (dy > nz) { s = Math.sqrt(1 + dy - sx - nz) * 2; w = (nx - sz) / s; x = (dx + sy) / s; y = s / 4; z = (ny + dz) / s; }
  else { s = Math.sqrt(1 + nz - sx - dy) * 2; w = (sy - dx) / s; x = (nx + sz) / s; y = (ny + dz) / s; z = s / 4; }
  o[i * 4] = x; o[i * 4 + 1] = y; o[i * 4 + 2] = z; o[i * 4 + 3] = w;
}
const size = (S, i, k, l) => { S.k[i] = k; S.s[i * 3] = l * WID[k] / 2; S.s[i * 3 + 1] = l / 2; S.s[i * 3 + 2] = l * THK[k] / 2; };
const made = {};
function unpack(g) {
  const b = Uint8Array.from(atob(g.d), c => c.charCodeAt(0)), n = g.n, p = new Int16Array(b.buffer, 0, n * 3), d = new Int8Array(b.buffer, n * 6, n * 2), m = new Int8Array(b.buffer, n * 8, n * 2), S = blank(g.ext);
  const oct = (a, i) => { let x = a[i * 2] / 127, y = a[i * 2 + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  for (let i = 0; i < n; i++) { const k = b[n * 10 + i], long = k === 8 || k === 9 || k === 10; S.p[i * 3] = p[i * 3] / 8000; S.p[i * 3 + 1] = p[i * 3 + 1] / 8000; S.p[i * 3 + 2] = p[i * 3 + 2] / 8000; quat(S.q, i, ...oct(d, i), ...oct(m, i)); size(S, i, k, b[n * 11 + i] / (long ? 175 : 1000) * (long ? 1 : FAT)); S.l[i * 2] = b[n * 12 + i]; S.l[i * 2 + 1] = b[n * 13 + i]; }
  return S;
}
const wait = {};
const load = name => made[name] ? Promise.resolve(made[name]) : wait[name] ||= new Promise((ok, no) => { const done = () => { made[name] = unpack(KG[name]); KG[name] = 0; ok(made[name]); }; if (window.KG?.[name]) return done(); const s = document.createElement('script'); s.src = `assets/js/g-${name}.js?v=1`; s.onload = done; s.onerror = no; document.head.append(s); });

/* A number built of grain, plump like a bead */
function number(text, crop) {
  const c = document.createElement('canvas'), H = 120, x = c.getContext('2d', { willReadFrequently: true }), f = `400 ${H}px ${getComputedStyle(doc).getPropertyValue('--head')}`; x.font = f; const w = Math.ceil(x.measureText(text).width) + 28, h = Math.round(H * 1.25); c.width = w; c.height = h; x.font = f; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.lineWidth = 9; x.strokeText(text, 14, H * .98); x.fillText(text, 14, H * .98);
  const a = x.getImageData(0, 0, w, h).data, D = F(w * h); let y0 = h, y1 = 0, x0 = w, x1 = 0, area = 0;
  for (let i = 0; i < w * h; i++) if (a[i * 4 + 3] > 127) { D[i] = 1e3; area++; const yy = i / w | 0, xx = i % w; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; }
  for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) { const i = y * w + X; if (D[i]) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - w] + 1, D[i - w - 1] + 1.41, D[i - w + 1] + 1.41); }
  for (let y = h - 2; y > 0; y--) for (let X = w - 2; X > 0; X--) { const i = y * w + X; if (D[i]) D[i] = Math.min(D[i], D[i + 1] + 1, D[i + w] + 1, D[i + w + 1] + 1.41, D[i + w - 1] + 1.41); }
  const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2, u = 1 / hh, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, S = blank([hw * u * 1.03, 1.2, .5]), front = M * .74, st = Math.sqrt(area / front), E = 13, L = st * u * 1.95; let n = 0;
  const put = (px, py, side, layer) => { const i = Math.round(py) * w + Math.round(px), e = D[i]; if (!e || n >= M) return; const gx = D[i + 1] - D[i - 1], gy = D[i + w] - D[i - w], t = Math.min(1, e / E), z = Math.sqrt(1 - (1 - t) ** 2) * E * u * side, m = 1 - t; let nx = -gx * m, ny = gy * m, nz = side * (.35 + t); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; S.p[n * 3] = (px - cx) * u; S.p[n * 3 + 1] = -(py - cy) * u + .12; S.p[n * 3 + 2] = z; const r = jit[n] * .9 - .45 + (jit2[n] > .8 ? 1.2 : 0); quat(S.q, n, -gy + gx * r + .01, -gx - gy * r + .02, 0, nx, ny, nz); size(S, n, crop, L * (.92 + jit3[n] * .16)); S.l[n * 2] = 150 + 105 * t; S.l[n * 2 + 1] = 255; n++; };
  for (let r = 0, y = y0; y <= y1; y += st * .93, r++) for (let X = x0 + (r % 2 ? st / 2 : 0); X <= x1; X += st) put(X + (rnd() - .5) * st * .35, y + (rnd() - .5) * st * .35, 1);
  for (let g = 0; g < 4000 && n < M * .86; g++) put(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), -1);
  const rad = hw * u; for (; n < N; n++) { const r = Math.sqrt(rnd()), t = rnd() * 6.283; S.p[n * 3] = Math.cos(t) * r * rad * 1.02; S.p[n * 3 + 1] = -.98 + (1 - r) * .1 + rnd() * .02; S.p[n * 3 + 2] = Math.sin(t) * r * .42; quat(S.q, n, rnd() - .5, .1, rnd() - .5, 0, 1, .2); size(S, n, crop, L * .95); S.l[n * 2] = 150; S.l[n * 2 + 1] = 190; }
  return S;
}

/* Winnowing: tray, falling grain, chaff on the wind, two heaps. w: 0 calm to 1 gale. Moves by itself, see fly(). */
const W = { w: .45, crop: 0 }, T1 = 700, T2 = 2300, T3 = 4300; // tray, falling grain, chaff in the air; the rest lies in heaps
function winnow() {
  const S = blank([1.34, 1.18, .5]), w = W.w, L = .05 * FAT, gale = Math.max(0, w - .62) / .38, calm = Math.max(0, .3 - w) / .3;
  for (let i = 0; i < N; i++) {
    let x, y, z, k = W.crop, a = jit[i], b = jit2[i], c = jit3[i], l = L * (.9 + c * .2), ao = 235, d = [a - .5, .3, b - .5], n = [0, 1, .4];
    if (i < T1) { // the tray, a flat reed scoop, half full
      const rim = i < 210, f = i / 210; k = 6; l = .085 * FAT;
      if (rim) { const e = f * 2.75; if (e < .92) { x = -1.2 + e; z = .46; d = [1, -.28, 0]; } else if (e < 1.83) { x = -1.2; z = .46 - (e - .92); d = [0, 0, 1]; } else { x = -1.2 + (e - 1.83); z = -.46; d = [1, -.28, 0]; } y = .06 + c * .05; n = [0, .6, 1]; }
      else if (i < 430) { const g = i - 210; x = -1.17 + (g % 20) / 20 * .94; z = -.42 + (g / 20 | 0) / 10 * .84; y = 0; d = g % 2 ? [1, -.28, 0] : [.05, 0, 1]; n = [.28, 1, 0]; l = .1 * FAT; k = g % 3 ? 6 : 7; }
      else { const r = Math.sqrt(a), th = b * 6.283; x = -.72 + Math.cos(th) * r * .44; z = Math.sin(th) * r * .36; y = .03 + .15 * (1 - r) + c * .02; k = c < .2 ? CHAFF : W.crop; n = [.2, 1, .3]; l = L; }
      y += .98 - (x + 1.2) * .28; ao = 235;
    } else if (i < T3) { x = -.3; y = .7; z = 0; if (i >= T2) { k = CHAFF; l = .055; } S.dyn = 1; }
    else {
      const chaffHeap = i % 6 === 0, blown = !chaffHeap && i % 7 < gale * 3.2, r = Math.pow(a, .6), t = b * 6.283, far = chaffHeap ? w > .3 : blown, R = far ? .5 : .74, H = far ? .16 + gale * .12 : .52 * (1 - gale * .4), cx = far ? .55 + w * .5 : -.12 + w * .2;
      x = cx + Math.cos(t) * r * R; z = Math.sin(t) * r * R * .72; y = -1.08 + H * (1 - r) ** 1.15 + (c - .5) * .02; if (chaffHeap) { k = CHAFF; l = .055; if (!far) y += .015; } n = [Math.cos(t) * .6, 1, Math.sin(t) * .6]; ao = 170 + 85 * (1 - r);
    }
    S.p[i * 3] = x; S.p[i * 3 + 1] = y; S.p[i * 3 + 2] = z; const m = Math.hypot(...n); quat(S.q, i, d[0], d[1], d[2], n[0] / m, n[1] / m, n[2] / m); size(S, i, k, l); S.l[i * 2] = ao; S.l[i * 2 + 1] = 255;
  }
  return S;
}
function fly(i, t, o) { // where a falling grain is now, in the winnowing picture's own units
  const chaff = i >= T2, a = jit[i], b = jit2[i], c = jit3[i], u = (t * (chaff ? .42 + c * .12 : .78) + a) % 1, w = W.w, gale = Math.max(0, w - .62) / .38, g = !chaff && c < gale * .5 ? 1 : 0;
  if (chaff) { const lift = w * 1.0; o[0] = -.3 + (b - .5) * .3 + u * lift * (1.35 + c * .9) + Math.sin(u * 14 + a * 9) * .05 * u; o[1] = .7 - (w < .3 ? 1.62 : 1.25 - w * .35 + c * .5) * Math.pow(u, 1.15) + Math.sin(u * 17 + b * 20) * .04; o[2] = (c - .5) * .5 + Math.sin(u * 11 + c * 20) * .06; }
  else { const v = u * u; o[0] = -.3 + (b - .5) * .34 + w * .28 * v + g * v * 1.1; o[1] = .7 - v * (1.45 + b * .28); o[2] = (c - .5) * .5; }
  return u;
}

/* ---------- stages ---------- */
const stages = [], slots = [...document.querySelectorAll('[data-s]')];
slots.forEach((el, i) => stages.push({ el, i, name: el.dataset.s, x: 0, y: 0, u: 100, yaw: 0, want: 0, pitch: +(el.dataset.pitch || .12), base: +(el.dataset.yaw || 0), sway: +(el.dataset.sway || .16), S: null, crop: -1, on: false, R: F(9) }));
const byName = Object.fromEntries(stages.map(s => [s.name, s]));
const pos = F(N * 3), off = F(N * 3), vel = F(N * 3), rot = F(N * 4), scl = F(N * 3), col = new Uint8Array(N * 4), lit = new Uint8Array(N * 4), own = new Int8Array(N).fill(-1), age = F(N).fill(9), lum = F(N * 2).fill(1), order = F(N);
for (let i = 0; i < N * 4; i++) rot[i] = rnd() - .5;

function measure() {
  const sy = scrollY; for (const s of stages) { const r = s.el.getBoundingClientRect(); s.x = r.left + r.width / 2; s.y = -(r.top + sy + r.height / 2); s.w = r.width; s.h = r.height; s.pt = s.el.closest('section').getBoundingClientRect().top + sy; fit(s); }
}
function fit(s) { if (!s.S) return; const [a, b, c] = s.S.ext, sp = Math.sin(Math.abs(s.pitch)), cp = Math.cos(s.pitch), ya = Math.abs(s.base) + s.sway * .6; const hw = Math.max(a * Math.cos(ya) + c * Math.sin(ya) * .8, .01), hh = b * cp + c * sp * .8; s.u = Math.min(s.w / 2 / hw, s.h / 2 / hh) * .93; }
function paint(i, s) { const k0 = s.S.k[i], k = s.crop >= 0 && (k0 === CROP || k0 === BAJ && s.name === 'ears') ? s.crop : k0, c = COL[k], v = 1 + (jit[i] - .5) * 2 * VAR[k], h = (jit2[i] - .5) * 18 * VAR[k] / .16; col[i * 4] = Math.min(255, c[0] * v + h); col[i * 4 + 1] = Math.min(255, c[1] * v); col[i * 4 + 2] = Math.max(0, Math.min(255, c[2] * v - h)); col[i * 4 + 3] = TYP[k]; if (k !== k0) { const l = s.S.s[i * 3 + 1] * (k0 === CROP && k ? .8 : 1); s.S.s[i * 3] = l * WID[k]; s.S.s[i * 3 + 1] = l; s.S.s[i * 3 + 2] = l * THK[k]; } }
function give(i, s, kick) { // hand grain i to stage s, keeping where it is now
  own[i] = s.i; const a = i * 3; place(i, s, tmp); let x = pos[a] - tmp[0], y = pos[a + 1] - tmp[1], z = pos[a + 2] - tmp[2]; const far = vh * 1.05, d = Math.hypot(x, y); if (d > far) { x *= far / d; y *= far / d; }
  if (still || !began) x = y = z = 0; off[a] = x; off[a + 1] = y; off[a + 2] = z; age[i] = kick ? 0 : -jit2[i] * .12; if (kick) { vel[a] += (jit[i] - .5) * kick; vel[a + 1] += (jit2[i] - .35) * kick; vel[a + 2] += (jit3[i] - .3) * kick; } paint(i, s);
}
const tmp = [0, 0, 0], loc = [0, 0, 0];
function place(i, s, o) { const p = s.S.p, a = i * 3, R = s.R, u = s.u; let x = p[a], y = p[a + 1], z = p[a + 2]; if (s.S.dyn && i >= T1 && i < T3) { fly(i, now, loc); x = loc[0]; y = loc[1]; z = loc[2]; } o[0] = s.x + u * (R[0] * x + R[1] * y + R[2] * z); o[1] = s.y + u * (R[3] * x + R[4] * y + R[5] * z); o[2] = u * (R[6] * x + R[7] * y + R[8] * z); }
function setRot(s) { const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cx = Math.cos(s.pitch), sx = Math.sin(s.pitch), R = s.R; R[0] = cy; R[1] = 0; R[2] = sy; R[3] = sx * sy; R[4] = cx; R[5] = -sx * cy; R[6] = -cx * sy; R[7] = sx; R[8] = cx * cy; const hy = s.yaw / 2, hx = s.pitch / 2, a = Math.sin(hx), b = Math.cos(hx), c = Math.sin(hy), d = Math.cos(hy); s.q = [a * d, b * c, a * c, b * d]; }

function show(name, S, crop = -1, kick = 260) { // new picture on a stage; its grains find their new places
  const s = byName[name]; if (!s) return; const old = s.S; s.S = S; s.crop = crop; fit(s); setRot(s); for (let i = 0; i < M; i++) if (own[i] === s.i) give(i, s, old && old !== S ? kick : 0); wake();
}

/* ---------- drawing ---------- */
let cv = document.getElementById('gl'); let gl = null, prog, U = {}, vh = innerHeight, vw = innerWidth, dpr = 1, began = false, now = 0, flat = null, bandCol = F(stages.length * 3);
const VS = `#version 300 es
layout(location=0) in vec3 v; layout(location=1) in vec3 p; layout(location=2) in vec4 q; layout(location=3) in vec3 s; layout(location=4) in vec4 c; layout(location=5) in vec4 l;
uniform vec4 cam; uniform vec2 res; uniform vec3 band[${stages.length}]; out vec3 n; out vec3 w; out vec4 col; out vec2 li; out vec3 sk; out vec3 bn; out vec3 vw;
vec3 rt(vec3 a){ return a + 2.*cross(q.xyz, cross(q.xyz, a) + q.w*a); }
void main(){ vec3 g=v; float pin=c.a>.2&&c.a<.45?.34:c.a>.6?.14:0.; float t=1.-pin*smoothstep(-.6,1.,v.y); g.xz*=t; if(c.a>.9) g.z+=.12*(1.-v.y*v.y)-.06; w=v; n=rt(normalize(v/s*max(s.y,.001))); sk=rt(vec3(0,0,1)); col=c; li=l.xy; bn=band[int(l.w*255.+.5)];
 vec3 P=p+rt(g*s); vec3 e=P-vec3(cam.xy,0.); vw=normalize(vec3(cam.xy,cam.z)-P); float d=cam.z-P.z; gl_Position=vec4(e.x*2.*cam.z/res.x, e.y*2.*cam.z/res.y, (d-cam.w)*1.0, d); gl_Position.z=(-1.+2.*(d-cam.w)/(cam.z*3.))*d; }`;
const FS = `#version 300 es
precision highp float; in vec3 n; in vec3 w; in vec4 col; in vec2 li; in vec3 sk; in vec3 bn; in vec3 vw; out vec4 o; uniform float night;
void main(){ vec3 N=normalize(n), S=normalize(sk), L=normalize(vec3(-.42,.7,.62)); vec3 b=pow(col.rgb,vec3(2.2)); 
 if(col.a>.9){ float cr=smoothstep(.16,.03,abs(w.x))*step(0.,w.z); b*=1.-.55*cr; b*=1.-.25*smoothstep(.75,1.,w.y); }
 else if(col.a>.3&&col.a<.4){ float em=smoothstep(.36,.12,length(vec2(w.x*1.4,w.y+.55)))*step(0.,w.z); b=mix(b,b*1.6+.05,em*.6); }
 float k=max(0.,dot(normalize(mix(N,S,.28)),L)); float sh=mix(.22,1.,li.y); float up=N.y*.5+.5;
 vec3 band=pow(bn,vec3(2.2)); vec3 amb=mix(band*.42+.05,vec3(.62,.64,.7),up*.75+.12)*mix(.3,1.,li.x);
 vec3 H=normalize(L+vw); float sp=pow(max(0.,dot(N,H)),26.)*.30*sh; float rim=pow(1.-max(0.,dot(N,vw)),3.)*.18*li.x;
 vec3 c=b*(amb*.78+vec3(1.55,1.46,1.3)*k*sh)+sp*vec3(1.,.95,.85)*(b+.12)*2.+rim*band; c=c/(1.+c*.16); o=vec4(pow(c,vec3(1./2.2)),1.); }`;
function boot() {
  gl = /flat/.test(q) ? null : cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) { flat = cv.getContext('2d'); doc.classList.add('flat'); return; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog); for (const u of ['cam', 'res', 'band', 'night']) U[u] = gl.getUniformLocation(prog, u);
  const small = lite || Math.min(innerWidth, innerHeight) < 600, A = small ? 6 : 8, B = lite ? 4 : small ? 5 : 6, v = [], ix = []; for (let y = 0; y <= B; y++) for (let x = 0; x < A; x++) { const t = Math.PI * y / B, f = 2 * Math.PI * (x + .5) / A; v.push(Math.sin(t) * Math.cos(f), -Math.cos(t), Math.sin(t) * Math.sin(f)); } for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) { const a = y * A + x, b = y * A + (x + 1) % A; if (y) ix.push(a, a + A, b); if (y < B - 1) ix.push(b, a + A, b + A); }
  gl.bindVertexArray(gl.createVertexArray()); const vb = (loc, n, t, nr, d, inst) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, inst ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, t, nr, 0, 0); if (inst) gl.vertexAttribDivisor(loc, 1); return b; };
  vb(0, 3, gl.FLOAT, false, new Float32Array(v)); buf = [[vb(1, 3, gl.FLOAT, false, pos, 1), pos], [vb(2, 4, gl.FLOAT, false, rot, 1), rot], [vb(3, 3, gl.FLOAT, false, scl, 1), scl], [vb(4, 4, gl.UNSIGNED_BYTE, true, col, 1), col], [vb(5, 4, gl.UNSIGNED_BYTE, true, lit, 1), lit]];
  const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(ix), gl.STATIC_DRAW); cnt = ix.length; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
}
let buf, cnt, cap = lite ? 1.5 : 2;
function resize() { vw = cv.clientWidth; vh = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); measure(); wake(); }

let base = 1e4, active = 0, last = 0, slow = 0, idle = 0, drag = null, asleep = false, bands = [];
function wake() { idle = 0; if (asleep) { asleep = false; last = 0; requestAnimationFrame(frame); } }
function frame(ms) {
  const t = ms / 1000, dt = Math.min(.034, last ? t - last : .016); if (last && !document.hidden) { slow = slow * .96 + (t - last) * .04; if (slow > .034 && cap > 1 && t > 6) { cap = Math.max(1, cap - .35); slow = .016; resize(); } } last = t; now = t;
  const sy = scrollY, mid = -(sy + vh / 2); let a = 0; // which two stages the reader is between
  while (a < stages.length - 1 && mid < stages[a + 1].y) a++; const A = stages[a], B = stages[Math.min(a + 1, stages.length - 1)], f = A === B ? 0 : Math.max(0, Math.min(1, (A.y - mid) / (A.y - B.y)));
  for (const s of A === B ? [A] : [A, B]) { const r = s.el.getBoundingClientRect(); s.x = r.left + r.width / 2; s.y = -(r.top + sy + r.height / 2); if (Math.abs(r.height - s.h) > 1 || Math.abs(r.width - s.w) > 1) { s.w = r.width; s.h = r.height; fit(s); } }
  active = f > .5 ? B.i : A.i; const g = (f - .16) / .62; let busy = false;
  for (const s of stages) { if (Math.abs(s.i - active) > 1 && !s.live) continue; const tw = s.base + s.want + (still || !gl ? 0 : Math.sin(t * .5 + s.i) * s.sway * (s.want ? .3 : 1)); s.yaw += (tw - s.yaw) * Math.min(1, dt * 7); setRot(s); if (!drag) s.want *= 1 - dt * .5; }
  const jump = !gl || still;
  for (let i = 0; i < M; i++) {
    const to = g > order[i] ? B : A; let s = stages[own[i]]; if (to.S && (!s || s !== to)) { give(i, to); s = to; } if (!s) { scl[i * 3] = 0; continue; }
    const j = i * 3, k = i * 4, S = s.S; place(i, s, tmp); age[i] += dt; const ag = age[i];
    if (!jump) {
      let x = off[j], y = off[j + 1], z = off[j + 2]; const d2 = x * x + y * y + z * z;
      if (d2 > .2 || vel[j] || vel[j + 1]) { const r = ag < 0 ? 0 : Math.min(1, ag / (.42 + jit3[i] * .25)), K = r * r * (46 + jit[i] * 40), C = .6 + r * 11.5; let vx = vel[j], vy = vel[j + 1], vz = vel[j + 2]; const G = (1 - r) * -1500;
        vx += (-K * x - C * vx) * dt; vy += (-K * y - C * vy + (y > 0 ? G : 0)) * dt; vz += (-K * z - C * vz) * dt; x += vx * dt; y += vy * dt; z += vz * dt; if (x * x + y * y + z * z < .2 && vx * vx + vy * vy + vz * vz < 9) x = y = z = vx = vy = vz = 0; off[j] = x; off[j + 1] = y; off[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; busy = true; }
      if (drag) { const dx = pos[j] - drag.x, dy = pos[j + 1] - drag.y, dd = dx * dx + dy * dy, rr = drag.r * drag.r; if (dd < rr && s === drag.s) { const p = (1 - dd / rr) * drag.f, l = Math.sqrt(dd) + 4; vel[j] += (dx / l * 420 + drag.vx * 6 + (jit[i] - .5) * 500) * p * dt * 14; vel[j + 1] += (dy / l * 420 + drag.vy * 6 + (jit2[i] - .5) * 500) * p * dt * 14; vel[j + 2] += (240 + jit3[i] * 420) * p * dt * 14; } }
    } else off[j] = off[j + 1] = off[j + 2] = 0;
    pos[j] = tmp[0] + off[j]; pos[j + 1] = tmp[1] + off[j + 1]; pos[j + 2] = tmp[2] + off[j + 2];
    const away = Math.min(1, (Math.abs(off[j]) + Math.abs(off[j + 1]) + Math.abs(off[j + 2])) / (s.u * .5)), e = jump ? 1 : Math.min(1, dt * 9), u = s.u, L = S.s;
    scl[j] += (L[j] * u - scl[j]) * e; scl[j + 1] += (L[j + 1] * u - scl[j + 1]) * e; scl[j + 2] += (L[j + 2] * u - scl[j + 2]) * e;
    // turn towards its place; tumble on the way
    const Q = S.q, sq = s.q, bx = Q[k], by = Q[k + 1], bz = Q[k + 2], bw = Q[k + 3], ax = sq[0], ay = sq[1], az = sq[2], aw = sq[3]; let qx = aw * bx + ax * bw + ay * bz - az * by, qy = aw * by - ax * bz + ay * bw + az * bx, qz = aw * bz + ax * by - ay * bx + az * bw, qw = aw * bw - ax * bx - ay * by - az * bz;
    const spin = S.dyn && i >= T1 && i < T3 ? 1 : away; if (spin > .02 && !jump) { const w = now * (3 + jit[i] * 6) * spin + jit2[i] * 6 * spin, sw = Math.sin(w), cw = Math.cos(w), ux = jit[i] - .5, uy = jit2[i] - .5, uz = jit3[i] - .5, ul = 1 / (Math.hypot(ux, uy, uz) + .01), X = ux * ul * sw, Y = uy * ul * sw, Z = uz * ul * sw; const nx = cw * qx + X * qw + Y * qz - Z * qy, ny = cw * qy - X * qz + Y * qw + Z * qx, nz = cw * qz + X * qy - Y * qx + Z * qw, nw = cw * qw - X * qx - Y * qy - Z * qz; qx = nx; qy = ny; qz = nz; qw = nw; }
    let r0 = rot[k], r1 = rot[k + 1], r2 = rot[k + 2], r3 = rot[k + 3]; const sg = r0 * qx + r1 * qy + r2 * qz + r3 * qw < 0 ? -1 : 1, m = jump ? 1 : away < .01 ? Math.min(1, dt * 16) : Math.min(1, dt * 10); r0 += (qx * sg - r0) * m; r1 += (qy * sg - r1) * m; r2 += (qz * sg - r2) * m; r3 += (qw * sg - r3) * m; const rl = 1 / (Math.hypot(r0, r1, r2, r3) || 1); rot[k] = r0 * rl; rot[k + 1] = r1 * rl; rot[k + 2] = r2 * rl; rot[k + 3] = r3 * rl;
    const li = i * 2, lz = 1 - Math.min(1, away * 2.2); lum[li] += ((S.l[li] * lz + 255 * (1 - lz)) - lum[li]) * e; lum[li + 1] += ((S.l[li + 1] * lz + 255 * (1 - lz)) - lum[li + 1]) * e; lit[k] = lum[li]; lit[k + 1] = lum[li + 1]; lit[k + 3] = s.i;
  }
  if (drag) { drag.f *= Math.pow(.02, dt); if (drag.f < .02 && !drag.held) drag = null; }
  if (K.skip) { /* testing: move without drawing */ }
  else if (gl) {
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const D = Math.max(vw, vh) * 1.7; gl.uniform4f(U.cam, vw / 2, mid, D, D * .25); gl.uniform2f(U.res, vw, vh); gl.uniform3fv(U.band, bandCol);
    for (const [b, d] of buf) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); } gl.drawElementsInstanced(gl.TRIANGLES, cnt, gl.UNSIGNED_BYTE, 0, M);
  } else draw2d(mid);
  if (!began) { began = true; doc.classList.add('gl-on'); }
  idle = busy || drag ? 0 : idle + 1; if ((still || !gl) && idle > 4 && !(byName.wind && active === byName.wind.i && !still && gl)) { asleep = true; return; }
  if (!K.hold) requestAnimationFrame(frame);
}
function draw2d(mid) { // no WebGL: the same grains, drawn flat, back to front
  const c = flat; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, vw, vh); const ix = Array.from({ length: M }, (_, i) => i).filter(i => { const y = mid - pos[i * 3 + 1] + vh / 2; return own[i] >= 0 && y > -20 && y < vh + 20; }).sort((a, b) => pos[a * 3 + 2] - pos[b * 3 + 2]), D = Math.max(vw, vh) * 1.7;
  for (const i of ix) { const j = i * 3, k = i * 4, m = D / (D - pos[j + 2]), x = vw / 2 + (pos[j] - vw / 2) * m, y = vh / 2 - (pos[j + 1] - mid) * m, qx = rot[k], qy = rot[k + 1], qz = rot[k + 2], qw = rot[k + 3], dx = 2 * (qx * qy - qw * qz), dy = 1 - 2 * (qx * qx + qz * qz), nx = 2 * (qx * qz + qw * qy), ny = 2 * (qy * qz - qw * qx), nz = 1 - 2 * (qx * qx + qy * qy), a = scl[j + 1] * m, w = scl[j] * m, ln = Math.max(w, a * Math.hypot(dx, dy)), sh = (.42 + .75 * Math.max(0, -.42 * nx + .7 * ny + .62 * nz) * (.3 + .7 * lit[k + 1] / 255)) * (.45 + .55 * lit[k] / 255) * 1.12; c.fillStyle = `rgb(${col[k] * sh | 0},${col[k + 1] * sh | 0},${col[k + 2] * sh | 0})`; c.beginPath(); c.ellipse(x, y, Math.max(.6, ln), Math.max(.5, w), Math.atan2(-dy, dx), 0, 6.3); c.fill(); }
}

/* ---------- touch ---------- */
for (const s of stages) {
  let px = 0, py = 0, down = false; const at = e => { const r = e.clientX, y = -(e.clientY + scrollY); return [r, y]; };
  s.el.addEventListener('pointerdown', e => { down = true; px = e.clientX; py = e.clientY; const [x, y] = at(e); drag = { s, x, y, vx: 0, vy: 0, r: Math.max(56, s.u * .42), f: 1, held: true }; wake(); s.el.dispatchEvent(new CustomEvent('rub', { bubbles: true })); });
  s.el.addEventListener('pointermove', e => { const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; if (e.pointerType === 'touch' && !down) return; const [x, y] = at(e); drag = { s, x, y, vx: dx * 20, vy: -dy * 20, r: Math.max(46, s.u * (down ? .34 : .2)), f: Math.min(1, (Math.abs(dx) + Math.abs(dy)) / 14) * (down ? .8 : .35), held: down }; if (down) s.want = Math.max(-1.1, Math.min(1.1, s.want + dx / s.w * 2.4)); wake(); });
  const up = () => { down = false; if (drag) drag.held = false; }; s.el.addEventListener('pointerup', up); s.el.addEventListener('pointercancel', up); s.el.addEventListener('pointerleave', up);
}

const K = window.KHOBO = { hold: /hold/.test(q), load, show, number, winnow: (w, crop) => { W.w = w; W.crop = crop; show('wind', winnow(), -1, 60); }, measure: () => { measure(); wake(); }, wake, stages, get active() { return active; }, get n() { return M; }, lite,
  settle(sec = 3) { K.hold = true; K.skip = true; const t = performance.now(); let k = 0; for (; k < sec * 30; k++) frame(base += 33.4); K.skip = false; frame(base += 33.4); if (gl) gl.finish(); return Math.round((performance.now() - t) / k * 100) / 100; },
  async start(first) { // first: {stage: picture}
    try { boot(); } catch (e) { console.error(e); gl = null; const c2 = cv.cloneNode(); cv.replaceWith(c2); cv = c2; flat = cv.getContext('2d'); doc.classList.add('flat'); }
    document.querySelectorAll('[data-s]').forEach((el, i) => { const c = getComputedStyle(el.closest('section')).backgroundColor.match(/[\d.]+/g); bandCol.set([c[0] / 255, c[1] / 255, c[2] / 255], i * 3); });
    addEventListener('resize', resize); addEventListener('scroll', wake, { passive: true }); new ResizeObserver(() => K.measure()).observe(document.body);
    for (let i = 0; i < N; i++) order[i] = .02 + .96 * jit3[i]; resize(); for (const s of stages) { s.yaw = s.base; setRot(s); }
    for (const [n, p] of Object.entries(first)) { const S = await load(p); show(n, S); if (!began && !K.hold) requestAnimationFrame(frame); }
  } };
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.hash || 0; }); cv.addEventListener('webglcontextrestored', () => { boot(); resize(); });
})();
