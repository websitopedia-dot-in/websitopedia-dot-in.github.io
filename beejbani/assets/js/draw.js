// The pen: every line on the wall is drawn here, in canvas 2D.
export const INK = '#1b0f24';
export const C = { sarson: '#ffc60a', tisi: '#5668f2', til: '#ff9cc2', leaf: '#1ea55b', deep: '#0b6e48', red: '#ee3524', orange: '#ff8420', rice: '#fffaf2', pond: '#1f2487', brown: '#8f3d14', bamboo: '#f3b54a' };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = t => 1 - Math.pow(1 - clamp(t), 3);
export const TAU = Math.PI * 2;
let g, D = 1;
export const use = c => { g = c; };
export const setD = d => { D = d; };
export const getD = () => D;
export const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// smooth curve through points
export function cr(p, closed = false, n = 8) {
  const out = [], L = p.length, at = i => closed ? p[(i + L) % L] : p[clamp(i, 0, L - 1)];
  for (let i = 0; i < (closed ? L : L - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]); }
  }
  if (!closed) out.push(p[L - 1]);
  return out;
}
export const oval = (x, y, a, b, n = 28, r = 0) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t) * a, s = Math.sin(t) * b; return [x + c * Math.cos(r) - s * Math.sin(r), y + c * Math.sin(r) + s * Math.cos(r)]; });
// a box with swelling sides: k = 2 oval, larger is squarer
export const swell = (x, y, a, b, k, n = 72) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU + Math.PI / 2, c = Math.cos(t), s = Math.sin(t); return [x + a * Math.sign(c) * Math.abs(c) ** (2 / k), y + b * Math.sign(s) * Math.abs(s) ** (2 / k)]; });

function trace(p, closed, t) {
  g.beginPath();
  if (t >= 1) { g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); if (closed) g.closePath(); return; }
  const q = closed ? [...p, p[0]] : p; let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  let left = L * t; g.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length && left > 0; i++) { const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) || 1e-6, f = Math.min(1, left / d); g.lineTo(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * f, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * f); left -= d; }
}
const when = o => D >= 1 ? 1 : ease((D - (o || 0) * .55) / .45);
// one shape: fill, then a single line, or a double line with short strokes across it
export function shape(p, o = {}) {
  const t = when(o.o), closed = o.closed !== false; if (t <= 0) return;
  g.lineJoin = g.lineCap = 'round';
  if (o.fill) { trace(p, closed, 1); const a = g.globalAlpha; g.globalAlpha = a * clamp((t - .3) / .4); g.fillStyle = o.fill; g.fill(); g.globalAlpha = a; }
  if (o.w === 0) return;
  trace(p, closed, t);
  if (o.dbl) {
    g.strokeStyle = o.ink || INK; g.lineWidth = o.dbl; g.stroke(); g.strokeStyle = o.inner || C.rice; g.lineWidth = o.dbl - (o.lw || 2) * 2; g.stroke();
    if (o.tick) ticks(p, closed, t, o.dbl, o.tick, o.ink || INK);
  } else { g.strokeStyle = o.ink || INK; g.lineWidth = o.w || 2; g.stroke(); }
}
function ticks(p, closed, t, w, gap, ink) {
  const q = closed ? [...p, p[0]] : p; let acc = 0, L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  let done = 0; g.beginPath();
  for (let i = 1; i < q.length; i++) { const dx = q[i][0] - q[i - 1][0], dy = q[i][1] - q[i - 1][1], d = Math.hypot(dx, dy) || 1e-6, nx = -dy / d * w / 2, ny = dx / d * w / 2; let s = gap - acc; for (; s <= d; s += gap) { if (done + s > L * t) break; const x = q[i - 1][0] + dx * s / d, y = q[i - 1][1] + dy * s / d; g.moveTo(x - nx, y - ny); g.lineTo(x + nx, y + ny); } acc = d - (s - gap); done += d; }
  g.strokeStyle = ink; g.lineWidth = 1.3; g.stroke();
}
export const line = (p, w = 2, ink = INK, o = 0) => shape(p, { closed: false, w, ink, o });
export function segs(list, w = 1.4, ink = INK, o = 0) { const t = when(o); if (t <= 0) return; g.beginPath(); for (const [a, b, c, d] of list) { g.moveTo(a, b); g.lineTo(a + (c - a) * t, b + (d - b) * t); } g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = w; g.stroke(); }
export function dot(x, y, r, fill = INK, o = 0, w = 0, ink = INK) { const t = when(o); if (t <= 0) return; g.beginPath(); g.arc(x, y, r * t, 0, TAU); g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = ink; g.lineWidth = w; g.stroke(); } }
export function at(x, y, a, s, f) { g.save(); g.translate(x, y); if (a) g.rotate(a); if (s !== 1) { Array.isArray(s) ? g.scale(...s) : g.scale(s, s); } f(); g.restore(); }
export function text(s, x, y, size, col = INK, o = 0) { const t = when(o); if (t <= .5) return; g.fillStyle = col; g.font = `${size * (/[^\x00-\x7f]/.test(s) ? .78 : 1)}px ${/[^\x00-\x7f]/.test(s) ? '"Yatra One"' : 'Jaini'}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }

// a leaf from its foot (0,0) along +x
export function leaf(x, y, a, L, w, fill = C.leaf, o = 0) {
  at(x, y, a, 1, () => {
    const p = []; for (let i = 0; i <= 9; i++) { const s = i / 9; p.push([L * s, -w * Math.sin(Math.PI * s ** .8)]); } for (let i = 8; i > 0; i--) { const s = i / 9; p.push([L * s, w * Math.sin(Math.PI * s ** .8)]); }
    shape(p, { fill, w: Math.min(2.2, 1 + w * .1), o });
    if (L > 16) { const v = [[L * .04, 0, L * .9, 0]]; for (let i = 1; i < 5; i++) { const s = i / 6 + .04, h = w * .72 * Math.sin(Math.PI * (s + .1) ** .8); v.push([L * s, 0, L * (s + .13), -h], [L * s, 0, L * (s + .13), h]); } segs(v, 1.1, INK, o + .1); }
  });
}
export const petal = (L, w, fill, k = .55, o = 0, lw = 2) => { const p = []; for (let i = 0; i <= 10; i++) { const s = i / 10; p.push([L * s, -w * Math.sin(Math.PI * s ** (1 / k * .7)) ** .8]); } for (let i = 9; i > 0; i--) { const s = i / 10; p.push([L * s, w * Math.sin(Math.PI * s ** (1 / k * .7)) ** .8]); } shape(p, { fill, w: lw, o }); };

// the three flowers. r = size, drop = 0..1 petals falling (tisi)
export function flower(kind, x, y, r, a = 0, o = 0, drop = 0) {
  const big = r > 26, lw = big ? 2.6 : r > 9 ? 1.6 : 1.1;
  if (kind === 'til') return bell(x, y, r, a, o);
  const n = kind === 'sarson' ? 4 : 5, col = kind === 'sarson' ? C.sarson : C.tisi, w = kind === 'sarson' ? .43 : .5;
  at(x, y, a, 1, () => {
    for (let i = 0; i < n; i++) {
      const q = clamp(drop * 1.9 - i * .18), ang = i / n * TAU + (n === 4 ? Math.PI / 4 : -Math.PI / 2);
      g.save(); if (q > 0) { g.rotate(-a); g.translate(Math.sin(i * 2.4 + q * 5) * r * .5 * q, q * q * r * 3.4); g.globalAlpha *= 1 - q ** 5; g.rotate(a + q * (i % 2 ? 2 : -2)); }
      g.rotate(ang); petal(r, r * w, col, .46, o, lw);
      if (r > 12) { const v = []; for (let k = -2; k <= 2; k++) v.push([r * .2, k * r * .03, r * (.78 - Math.abs(k) * .07), k * r * w * .36]); segs(v, big ? 1.8 : 1, n === 5 ? '#fff' : '#e08a00', o + .15); }
      g.restore();
    }
    dot(0, 0, r * .17, n === 4 ? C.leaf : C.rice, o, lw);
    if (big) for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .3; line([[Math.cos(t) * r * .15, Math.sin(t) * r * .15], [Math.cos(t) * r * .31, Math.sin(t) * r * .31]], 2, INK, o + .2); dot(Math.cos(t) * r * .33, Math.sin(t) * r * .33, r * .035, C.orange, o + .2, 1.4); }
  });
}
function bell(x, y, r, a, o) {
  at(x, y, a, r / 40, () => {
    const lw = 40 / r * (r > 26 ? 2.6 : r > 9 ? 1.6 : 1.1);
    line([[0, -44], [2, -30]], lw * 1.6, INK, o);
    shape(cr([[-9, -30], [9, -30], [15, -8], [21, 16], [34, 27], [22, 36], [10, 31], [0, 42], [-10, 31], [-22, 36], [-34, 27], [-21, 16], [-15, -8]], true, 5), { fill: '#fff', w: lw, o });
    shape(cr([[-24, 24], [-10, 17], [0, 20], [10, 17], [24, 24], [12, 27], [0, 34], [-12, 27]], true, 5), { fill: C.til, w: lw * .7, o: o + .1 });
    if (r > 7) segs([[-7, -24, -13, 10], [-2, -25, -4, 13], [3, -25, 5, 13], [8, -24, 14, 10]], lw * .6, '#e0578f', o + .15);
    shape([[-13, -26], [-10, -34], [0, -31], [10, -34], [13, -26], [5, -28], [0, -22], [-5, -28]], { fill: C.leaf, w: lw * .7, o });
  });
}
// a whole plant standing at (x,y), h tall
export function plant(kind, x, y, h, sway = 0, o = 0, dense = 1) {
  const B = t => [x + sway * h * t * t, y - h * t], S = h / 200, lw = clamp(2.4 * S, 1.4, 4);
  const stem = Array.from({ length: 9 }, (_, i) => B(i / 8 * .97));
  if (kind === 'sarson') {
    line(stem, lw * 1.7, C.deep, o);
    [[.05, 1, 46], [.12, -1, 52], [.23, 1, 42], [.34, -1, 34], [.46, 1, 26]].forEach(([t, d, L], i) => leaf(...B(t), d > 0 ? -.45 : Math.PI + .45, L * S, L * S * .24, i % 2 ? C.leaf : C.deep, o + .1 + t * .4));
    [[.6, 1], [.66, -1], [.73, 1]].forEach(([t, d]) => { const [a, b] = B(t), e = [a + d * 30 * S, b - 26 * S]; line(cr([[a, b], [a + d * 18 * S, b - 7 * S], e], false, 4), lw, C.deep, o + .3); for (let i = 0; i < 4; i++) flower(kind, e[0] + Math.cos(i * 1.7) * 7 * S, e[1] - 4 * S + Math.sin(i * 1.7) * 7 * S, 8.5 * S, i, o + .45); });
    for (let i = 0; i < 5; i++) { const [a, b] = B(.66 + i * .05), d = i % 2 ? 1 : -1; line([[a, b], [a + d * 7 * S, b - 3 * S], [a + d * 10 * S, b - 20 * S]], lw * .9, C.leaf, o + .35); }
    const [tx, ty] = B(.97); [[0, -12], [-14, -4], [14, -4], [-9, 9], [9, 9], [0, 0], [-19, 10], [19, 10]].slice(0, dense ? 8 : 5).forEach(([a, b], i) => flower(kind, tx + a * S * 1.1, ty + b * S * 1.1, 11 * S, i * .7, o + .5));
  } else if (kind === 'tisi') {
    line(stem.slice(0, 6), lw * 1.3, C.deep, o);
    for (let i = 0; i < 15; i++) { const t = .06 + i * .04, d = i % 2 ? 1 : -1; leaf(...B(t), d > 0 ? -.85 : Math.PI + .85, 25 * S, 3.4 * S, i % 3 ? C.leaf : C.deep, o + .1 + t * .5); }
    [[.58, -44, -56, 1], [.6, 42, -64, 1], [.62, -19, -76, 1], [.62, 15, -58, 0], [.6, -60, -30, 0], [.6, 58, -34, 0], [.62, 1, -84, 1]].forEach(([t, dx, dy, f], i) => { const [a, b] = B(t), e = [a + dx * S + sway * h * .3, b + dy * S]; line(cr([[a, b], [a + dx * S * .4, b + dy * S * .62], e], false, 5), lw, C.deep, o + .3); if (f) flower(kind, e[0], e[1], 16 * S, i * .5, o + .5); else { dot(e[0], e[1], 7 * S, C.bamboo, o + .5, lw * .8); segs([[e[0], e[1] - 7 * S, e[0], e[1] - 12 * S], [e[0] - 3 * S, e[1] - 4 * S, e[0] - 2 * S, e[1] + 5 * S], [e[0] + 3 * S, e[1] - 4 * S, e[0] + 2 * S, e[1] + 5 * S]], 1.2, INK, o + .55); } });
  } else {
    line(stem, lw * 1.8, C.deep, o);
    [.1, .24, .38, .52, .66, .79].forEach((t, i) => { const [a, b] = B(t), L = (62 - i * 8) * S; for (const d of [1, -1]) { leaf(a, b, d > 0 ? -.3 : Math.PI + .3, L, L * .2, (i + (d > 0)) % 2 ? C.leaf : C.deep, o + .1 + t * .4); if (i > 0 && i < 3) { shape(oval(a + d * 7 * S, b - 11 * S, 4.2 * S, 11 * S, 14), { fill: C.bamboo, w: lw * .7, o: o + .4 }); segs([[a + d * 7 * S, b - 19 * S, a + d * 7 * S, b - 3 * S]], 1, INK, o + .45); } if (i >= 3) bell(a + d * 13 * S, b + 9 * S, 10.5 * S, d * -.35, o + .5); } });
    const [tx, ty] = B(.97); for (const d of [-1.9, -1.1, -1.57]) leaf(tx, ty, d, 20 * S, 4 * S, C.leaf, o + .5);
  }
}
export const G = () => g;
export const resample = (p, n) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const T = c[c.length - 1], out = []; let j = 0; for (let i = 0; i <= n; i++) { const d = T * i / n; while (j < c.length - 2 && c[j + 1] < d) j++; const f = (d - c[j]) / (c[j + 1] - c[j] || 1); out.push([p[j][0] + (p[j + 1][0] - p[j][0]) * f, p[j][1] + (p[j + 1][1] - p[j][1]) * f]); } return out; };
// plants are painted once and then only leant and stretched, which keeps slow phones smooth
let cache = new Map(), res = 1; export const fresh = q => { cache = new Map(); res = q; };
export function stand(kind, x, y, h, lean = 0, o = 0, dense = 1) {
  const t = when(o); if (t <= 0 || h < 8) return; const H = Math.ceil(h / 24) * 24, key = kind + H + dense; let c = cache.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(H * 1.1 * res); c.height = Math.ceil(H * 1.3 * res); const main = g, d = D; g = c.getContext('2d'); g.scale(res, res); D = 1; plant(kind, H * .55, H * 1.2, H, 0, 0, dense); g = main; D = d; cache.set(key, c); }
  const k = h / H; g.save(); g.transform(k, 0, -lean * k, k * t, x, y); g.drawImage(c, -H * .55, -H * 1.2, H * 1.1, H * 1.3); g.restore();
}
