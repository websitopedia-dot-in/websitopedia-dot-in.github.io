// The six bodies that hold the words: tortoise, pot, peacock, winnowing tray, elephant, house. R is the box of words; each body is drawn round it.
import { INK, C, TAU, clamp, ease, rnd, cr, oval, swell, shape, line, segs, dot, at, text, leaf, petal, flower, stand, resample, G, getD } from './draw.js?v=1';
const { sin, cos, PI, abs, max, min, floor } = Math;
const KIND = ['sarson', 'tisi', 'til'], BAND = [C.red, C.sarson, C.leaf, C.tisi, C.til, C.orange];
const eye = (x, y, r, a = 0, look = 0) => at(x, y, a, r / 10, () => { shape([[-15, 1], [-7, -7], [3, -8], [14, 0], [4, 7], [-7, 6]].length ? cr([[-16, 1], [-6, -8], [6, -8], [16, 1], [6, 7], [-6, 7]], true, 5) : [], { fill: '#fff', w: 2.4 }); dot(look * 4, -.5, 5.2, INK, .3); });
// row of petals between two edges of a band, following closed points a (outer) and b (inner)
function ring(a, b, n, o) { const L = a.length, st = L / n; for (let i = 0; i < n; i++) { const p = []; for (let k = 0; k <= 4; k++) p.push(a[floor(i * st + k * st / 4) % L]); for (let k = 4; k >= 0; k--) p.push(b[floor(i * st + k * st / 4) % L]); shape(p, { fill: BAND[i % 6], w: 1.8, o: o + .3 * i / n }); const m = floor((i + .5) * st) % L, x = (a[m][0] + b[m][0]) / 2, y = (a[m][1] + b[m][1]) / 2; dot(x, y, 2.6, C.rice, o + .35, 1.2); } }
const foot = (x, y, h, w, fill, sw = 0, toes = 3, o = .1) => { shape(cr([[x - w * .5, y - h], [x - w * .46 + sw * .5, y - h * .4], [x - w * .56 + sw, y], [x + w * .56 + sw, y], [x + w * .46 + sw * .5, y - h * .4], [x + w * .5, y - h]], true, 4), { fill, w: 2.6, o }); for (let i = 0; i < toes; i++) shape(oval(x + sw + (i - (toes - 1) / 2) * w * .3, y - 2, w * .13, w * .15, 10), { fill: C.rice, w: 1.5, o: o + .2 }); segs([[x - w * .45 + sw * .2, y - h * .55, x + w * .45 + sw * .2, y - h * .55], [x - w * .45 + sw * .2, y - h * .45, x + w * .45 + sw * .2, y - h * .45]], 1.4, INK, o + .2); };

export function tortoise(R, u, T, s) {
  const pad = 17 * u, cx = R.x + R.w / 2, hw = R.w / 2 + pad, B = R.y + R.h + 9 * u, top = R.y - 34 * u, hh = (B - top), walk = s.still ? 0 : 1;
  const gy = B + 30 * u;
  [.14, .36, .66, .87].forEach((f, i) => foot(cx - hw + 2 * hw * f, gy, 44 * u, 36 * u, i % 2 ? C.leaf : C.deep, walk * sin(T * 1.6 + i * PI * .9) * 5 * u));
  shape(cr([[cx + hw - 14 * u, B - 22 * u], [cx + hw + 20 * u, B - 12 * u + sin(T * 2) * 3 * walk], [cx + hw - 14 * u, B - 4 * u]], true, 5), { fill: C.leaf, w: 2.4, o: .1 });
  // head: s.hide 0..1 pulls it in
  const hx = cx - hw - 21 * u + s.hide * 44 * u, hy = B - 62 * u + sin(T * 1.6) * 3 * u * walk + s.hide * 22 * u;
  shape(cr([[cx - hw + 26 * u, B - 44 * u], [hx + 12 * u, hy - 10 * u], [hx + 4 * u, hy + 12 * u], [cx - hw + 26 * u, B - 6 * u]], true, 6), { fill: C.leaf, w: 2.6, o: .1 });
  shape(cr([[hx + 20 * u, hy - 15 * u], [hx, hy - 20 * u], [hx - 21 * u, hy - 10 * u], [hx - 26 * u, hy + 4 * u], [hx - 12 * u, hy + 14 * u], [hx + 14 * u, hy + 14 * u]], true, 6), { fill: C.leaf, w: 2.8, o: .1 });
  segs([[hx - 24 * u, hy + 5 * u, hx - 10 * u, hy + 6 * u]], 2, INK, .3); eye(hx - 4 * u, hy - 5 * u, 7 * u, 0, -.8);
  for (let i = 0; i < 4; i++) dot(hx + (15 + i * 6) * u, hy + (4 + i * 4) * u, 2 * u, C.sarson, .4, 1);
  const k = 3.7, a = swell(cx, B, hw + 3 * u, hh, k, 120).map(([x, y]) => [x, min(y, B)]), b = swell(cx, B, hw - 15 * u, hh - 17 * u, k, 120).map(([x, y]) => [x, min(y, B)]);
  shape(a, { fill: C.rice, w: 3, o: 0 });
  const n = 16, N = n * 6, up = p => resample(p.slice(30, 91), N), A = up(a), Bn = up(b); // the dome only
  for (let i = 0; i < n; i++) { const f = i * 6, q = j => clamp(j, 0, N), p = []; for (let m = 0; m <= 6; m++) p.push(A[q(f + m)]); for (let m = 6; m >= 0; m--) p.push(Bn[q(f + m)]); shape(p, { fill: BAND[i % 6], w: 2, o: .1 + i * .02 }); const m = q(f + 3), x = (A[m][0] + Bn[m][0]) / 2, y = (A[m][1] + Bn[m][1]) / 2; dot(x, y, 4 * u, C.rice, .4, 1.6); dot(x, y, 1.4 * u, INK, .45); }
  shape(a, { dbl: 7 * u, lw: 2, tick: 6, o: 0 });
  shape([[cx - hw - 6 * u, B - 6 * u], [cx + hw + 6 * u, B - 6 * u], [cx + hw + 1 * u, B + 7 * u], [cx - hw - 1 * u, B + 7 * u]], { fill: C.red, w: 2.6, o: .15 });
  const z = []; for (let x = cx - hw; x < cx + hw - 6; x += 12) z.push([x, B + 5 * u, x + 6, B - 4 * u], [x + 6, B - 4 * u, x + 12, B + 5 * u]); segs(z, 1.6, C.rice, .3);
  return { x: cx, y: top - 1, w: hw * 2, dome: x => { const q = clamp(abs(x - cx) / (hw + 3 * u), 0, .97); return B - hh * (1 - q ** k) ** (1 / k); } };
}
export function grove(b, avail, u, T, s) {
  const H = min(avail - 26 * u, 380 * u), w = b.w * .5, sw = i => s.still ? 0 : sin(T * .9 + i * 1.7) * .035 + s.gust * .1 * sin(T * 7 + i);
  const P = [['tisi', -.86, .56], ['til', .86, .55], ['til', -.3, .7], ['tisi', .32, .72], ['sarson', -.6, .78], ['sarson', .6, .8], ['tisi', -.13, .5], ['sarson', .04, .98]];
  P.forEach(([k, x, h], i) => { const on = s.seed === k, X = b.x + x * w; stand(k, X, (b.dome ? b.dome(X) : b.y) + 3, max(40, H * h * (on ? 1.04 : .86)) * (.9 + .1 * ease(getD())), sw(i), .12 + i * .03); });
}

export function pot(R, u) {
  const cx = R.x + R.w / 2, B = R.y + R.h + 26 * u, L = R.x - 15 * u, Q = R.x + R.w + 15 * u, ny = R.y - 40 * u, nw = min(R.w * .27, 120 * u), sh = R.w * .5, my = R.y + R.h * .45;
  const half = [[nw * .84, ny + 12 * u], [nw * .8, ny + 22 * u], [sh * .86, R.y - 3 * u], [sh + 13 * u, my - R.h * .2], [sh + 15 * u, my + R.h * .15], [sh + 4 * u, R.y + R.h - 6 * u], [sh * .8, B - 6 * u], [sh * .56, B]];
  const out = cr([...half.map(([x, y]) => [cx + x, y]), ...half.reverse().map(([x, y]) => [cx - x, y])], true, 7);
  shape(cr([[cx - sh * .56, B - 5 * u], [cx - sh * .62, B + 11 * u], [cx + sh * .62, B + 11 * u], [cx + sh * .56, B - 5 * u]], false, 5), { fill: C.red, w: 2.6 });
  shape(out, { fill: C.rice, w: 0 });
  // painted shoulder
  const g = G(); g.save(); g.beginPath(); out.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.clip();
  const y1 = R.y - 4 * u, n = Math.round(R.w / (26 * u)), st = (R.w + 30 * u) / n;
  shape([[L, ny], [Q, ny], [Q, y1 - 13 * u], [L, y1 - 13 * u]], { fill: C.red, w: 2, o: .1 });
  for (let i = 0; i <= n; i++) at(L + i * st, y1 - 13 * u, PI / 2, 1, () => petal(17 * u, 9 * u, i % 2 ? C.sarson : C.leaf, .5, .15 + i * .01, 1.8));
  segs(Array.from({ length: n * 2 }, (_, i) => [L + i * st / 2, ny + 16 * u, L + i * st / 2 + 5 * u, y1 - 17 * u]), 1.4, C.rice, .25);
  shape([[L, B - 13 * u], [Q, B - 13 * u], [Q, B + 3], [L, B + 3]], { fill: C.orange, w: 2, o: .15 }); segs(Array.from({ length: n * 3 }, (_, i) => [L + i * st / 3, B - 11 * u, L + i * st / 3, B]), 1.4, INK, .3);
  g.restore();
  shape(out, { dbl: 7 * u, tick: 6 });
  shape(cr([[cx - nw, ny + 5 * u], [cx - nw - 5 * u, ny - 3 * u], [cx - nw, ny - 11 * u], [cx + nw, ny - 11 * u], [cx + nw + 5 * u, ny - 3 * u], [cx + nw, ny + 5 * u]], true, 5), { fill: C.sarson, w: 2.8, o: .1 });
  segs(Array.from({ length: 11 }, (_, i) => [cx - nw + (i + .5) * nw * 2 / 11 - 4 * u, ny + 3 * u, cx - nw + (i + .5) * nw * 2 / 11 + 4 * u, ny - 9 * u]), 1.6, INK, .3);
  return { x: cx, y: ny - 10 * u, w: nw * 2 };
}
// the giant flower, pod or seed standing in the pot
export function specimen(b, avail, aw, u, T, s) {
  const r = min(avail * .29, aw * .24, 150 * u), cy = b.y - max(r * 1.55, avail * .56), sw = s.still ? 0 : sin(T * .8) * 5, x = b.x + sw, k = s.seed, m = s.part, cut = ease(s.open), dk = C.deep;
  const n = 2; // smaller plants beside it
  for (let i = 0; i < n; i++) for (const d of [-1, 1]) stand(k, b.x + d * b.w * (.2 + i * .13), b.y + 4, avail * (.62 - i * .1) * (aw > 620 ? 1.1 : 1), d * (.4 + i * .34) + sin(T * .9 + i + d) * .02 * !s.still, .1 + i * .06, 0);
  const stem = cr([[b.x, b.y + 6], [b.x - 6, (b.y + cy) / 2 + r * .3], [x, cy + r * .4]], false, 8);
  line(stem, 9 * u, INK, .05); line(stem, 5 * u, C.leaf, .05);
  for (const d of [-1, 1]) leaf(b.x - 3, b.y - (b.y - cy - r) * .35, d > 0 ? -.5 : PI + .5, r * .9, r * (k === 'tisi' ? .1 : .24), d > 0 ? C.leaf : dk, .2);
  if (m === 'flower') {
    if (k === 'til') flower('til', x, cy - r * .1, r * 1.12, s.still ? 0 : sin(T * 1.1) * .07, .15);
    else { if (s.drop > 0 && k === 'tisi') { at(0, 0, 0, 1, () => { if (s.drop > .62) flower(k, x, cy, r * 1.15 * ease((s.drop - .62) / .38), 0, 0); }); flower(k, x, cy, r * 1.15, 0, 0, s.drop / .8); } else flower(k, x, cy, r * 1.15, s.still ? 0 : sin(T * .5) * .08, .15); }
  } else if (m === 'pod') {
    if (k === 'sarson') at(x, cy + r * .72, .22, 1, () => {
      const L = r * 2.3, w = r * .24, g = cut * r * .55;
      for (let i = 0; i < 9; i++) { const y = -L * (.12 + i * .085); dot((i % 2 ? .09 : -.09) * r, y, r * .1, i % 3 ? C.brown : C.sarson, .3, 2); }
      line([[0, 0], [0, -L * .98]], 2.6, INK, .2);
      for (const d of [-1, 1]) at(0, -L * .84, d * -cut * .42, 1, () => { const p = cr([[0, 0], [d * w * .8, L * .1], [d * w, L * .4], [d * w * .85, L * .72], [0, L * .84]], false, 6); shape(p, { fill: d > 0 ? '#e0a92c' : C.bamboo, w: 2.8, o: .15 }); segs(Array.from({ length: 6 }, (_, i) => [d * w * .25, L * (.14 + i * .11), d * w * .75, L * (.18 + i * .11)]), 1.7, INK, .3); });
      shape([[-4 * u, -L * .84], [0, -L * 1.06], [4 * u, -L * .84]], { fill: C.leaf, w: 2.4, o: .25 });
    });
    else if (k === 'tisi') {
      at(x, cy, 0, 1, () => {
        for (let i = 0; i < 5; i++) at(0, 0, i / 5 * TAU + PI / 2, 1, () => petal(r * 1.35, r * .3, i % 2 ? C.leaf : dk, .5, .1, 2.4));
        shape(oval(0, 0, r, r, 40), { fill: C.bamboo, w: 3, o: .15 }); shape(oval(0, 0, r * .9, r * .9, 40), { fill: C.rice, w: 2, o: .2 });
        for (let i = 0; i < 5; i++) at(0, 0, i / 5 * TAU - PI / 2, 1, () => { segs([[r * .16, 0, r * .88, 0]], 2.6, INK, .25); for (const d of [.26, 1]) at(cos(d) * r * (.55 + cut * .06), sin(d) * r * (.55 + cut * .06), d, 1, () => { const p = petal; g2(r); p(r * .4, r * .15, C.brown, .6, .35, 2.2); segs([[r * .1, -r * .04, r * .27, -r * .04]], 2, '#ffd7a8', .45); }); });
        dot(0, 0, r * .15, C.sarson, .3, 2.4);
      });
    } else at(x, cy + r * .8, 0, 1, () => {
      const L = r * 1.9, w = r * .42, o2 = cut * r * .42;
      for (let i = 0; i < 7; i++) { const f = s.still ? .5 : (T * .55 + i / 7) % 1, a = (i / 6 - .5) * 1.5; if (cut > .5) at(sin(a) * r * (.3 + f * 1.1), -L * .92 - r * (1.05 * f - 1.35 * f * f), i + f * 3, 1, () => petal(r * .2, r * .075, i % 2 ? '#241322' : '#fff', .6, .3, 2)); }
      shape(cr([[-w * .5, 0], [-w, -L * .25], [-w * .98, -L * .7], [-w * .7 - o2, -L], [-w * .18 - o2 * .3, -L * .84], [0, -L * .8], [w * .18 + o2 * .3, -L * .84], [w * .7 + o2, -L], [w * .98, -L * .7], [w, -L * .25], [w * .5, 0]], true, 5), { fill: '#b9cf3a', w: 3, o: .15 });
      line(cr([[-w * .35, -4], [-w * .5, -L * .4], [-w * .42, -L * .8]], false, 5), 2.2, INK, .3); line(cr([[w * .35, -4], [w * .5, -L * .4], [w * .42, -L * .8]], false, 5), 2.2, INK, .3); line([[0, -2], [0, -L * .78]], 2.6, INK, .25);
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const y = -L * (.16 + i * .1); segs([[d * w * .1, y, d * w * .3, y - 5]], 2, INK, .35); }
      shape([[-w * .7, 2], [-w * .9, -r * .22], [0, -r * .08], [w * .9, -r * .22], [w * .7, 2]], { fill: C.leaf, w: 2.4, o: .2 });
    });
  } else at(x, cy, 0, 1, () => {
    const p = [[0, -.08], [-.62, -.36], [.6, -.42], [-.52, .44], [.56, .4], [.02, -.86], [.02, .82]];
    shape(oval(0, 0, r * 1.32, r * 1.32, 48), { fill: C.rice, w: 0, o: .05 }); shape(oval(0, 0, r * 1.32, r * 1.32, 48), { dbl: 6 * u, tick: 6, o: .05 });
    p.forEach(([a, b2], i) => { const X = a * r, Y = b2 * r, o = .15 + i * .03; if (k === 'sarson') { dot(X, Y, r * .29, i % 3 ? C.brown : C.sarson, o, 2.8); for (const q of [.2, .12]) shape(oval(X, Y, r * q, r * q, 18), { ink: i % 3 ? '#ffcf9d' : INK, w: 1.7, o: o + .1 }); } else at(X, Y, i * 1.3 + sin(T + i) * .05 * !s.still, 1, () => { g2(r); const tis = k === 'tisi', L = r * (tis ? .74 : .66); G().translate(-L / 2, 0); petal(L, r * (tis ? .2 : .19), tis ? (i % 3 ? C.brown : '#e2a83a') : (i % 2 ? '#241322' : '#fff6e4'), .62, o, 2.8); if (tis) line(cr([[L * .3, -r * .07], [L * .55, -r * .11], [L * .78, -r * .05]], false, 4), 3, '#ffe3bd', o + .15); else segs([[L * .25, 0, L * .7, 0]], 1.8, i % 2 ? '#fff' : INK, o + .15); }); });
  });
  return { x, y: cy, r: r * 1.3 };
}
const g2 = () => { };

export function peacock(R, u, T, s, b, avail, aw) {
  const cx = b.x, cy = b.y - (b.apart ? 34 : 4) * u, AN = i => PI + .06 + (i + .5) / 12 * (PI - .12), r = min(avail - (b.apart ? 40 : 6) * u, aw / 2 - 8 * u, 400 * u), hits = [];
  const order = [...Array(12).keys()].filter(i => i !== s.month); order.push(s.month);
  for (const i of order) {
    const on = i === s.month, a = AN(i) + (s.still ? 0 : sin(T * .8 + i * .5) * .006), k = r * (on ? 1 : .9);
    at(cx, cy, a, 1, () => {
      const w = r * (on ? .145 : .118); shape(cr([[0, -3], [k * .45, -w * .52], [k * .74, -w * .93], [k * .92, -w * .8], [k, 0], [k * .92, w * .8], [k * .74, w * .93], [k * .45, w * .52], [0, 3]], true, 5), { fill: on ? C.sarson : i % 2 ? C.leaf : '#0f8f86', w: on ? 3.2 : 2.2, o: .05 + i * .03 });
      const v = [[k * .1, 0, k * .64, 0]]; for (let q = 0; q < 6; q++) { const f = .3 + q * .055; v.push([k * f, 0, k * (f + .05), -w * f * .85], [k * f, 0, k * (f + .05), w * f * .85]); } segs(v, 1.2, INK, .15 + i * .03);
      dot(k * .82, 0, w * .74, on ? C.red : C.pond, .2 + i * .03, 2);
      G().translate(k * .82, 0); G().rotate(-a); text(s.letters[i], 0, w * .06, w * 1.12, '#fff', .3 + i * .02);
    });
    // one mark for each seed: open ring while it grows, its flower while it blooms
    KIND.forEach((q, n) => { const st = s.stages[q][i], d = k * (.62 - n * .125), x = cx + cos(a) * d, y = cy + sin(a) * d; if (st) { if (st === 3) { dot(x, y, r * .056, C.rice, .35, 1.6); flower(q, x, y - (q === 'til' ? r * .004 : 0), r * (q === 'til' ? .042 : .055), 0, .4); } else { dot(x, y, r * .036, st === 1 ? C.rice : C[q], .35, 1.8); if (st === 5) segs([[x - r * .022, y + r * .022, x + r * .022, y - r * .022]], 2.4, INK, .4); } } });
    hits[i] = { x: cx + cos(a) * k * .8, y: cy + sin(a) * k * .8, r: r * .12 };
  }
  // body round the words, two legs
  const bx = R.x + R.w / 2, foot0 = b.apart ? b.y - 22 * u : 0, B = foot0 || R.y + R.h + 12 * u; for (const d of [-1, 1]) { const x = cx + d * (b.apart ? 16 * u : R.w * .17); line([[x, B - 6], [x + 3 * u, B + 17 * u]], 7 * u, INK, .1); line([[x, B - 6], [x + 3 * u, B + 17 * u]], 3 * u, C.orange, .1); line([[x - 13 * u, B + 25 * u], [x + 3 * u, B + 15 * u], [x + 18 * u, B + 25 * u]], 4.5 * u, INK, .2); line([[x + 3 * u, B + 15 * u], [x + 3 * u, B + 26 * u]], 4.5 * u, INK, .2); }
  const a = swell(bx, R.y + R.h / 2 + 1 * u, R.w / 2 + 21 * u, R.h / 2 + 16 * u, 6, 120), c = swell(bx, R.y + R.h / 2 + 1 * u, R.w / 2 + 11 * u, R.h / 2 + 7 * u, 8, 120);
  shape(a, { fill: C.pond, w: 3 }); segs(a.map((p, i) => [p[0], p[1], c[i][0], c[i][1]]), 1.6, '#7f8dff', .1); shape(c, { fill: C.rice, w: 2.6 });
  // neck and head
  const nh = r * .5, ny = b.apart ? b.y - 34 * u : R.y - 10 * u, nod = s.still ? 0 : sin(T * 1.3) * 4 * u, hx = cx - r * .05 + nod, hy = ny - nh, N = cr([[cx, ny + 8 * u], [cx + r * .05, ny - nh * .4], [hx, hy]], false, 10), W = i => r * (.105 - .062 * (i / (N.length - 1)));
  const lft = [], rgt = []; N.forEach(([x, y], i) => { lft.push([x - W(i) - (i < 3 ? (3 - i) * 5 * u : 0), y]); rgt.push([x + W(i) + (i < 3 ? (3 - i) * 5 * u : 0), y]); });
  for (let i = -2; i <= 2; i++) { const t = -PI / 2 + i * .26, q = r * .15; line([[hx, hy - r * .03], [hx + cos(t) * q, hy + sin(t) * q]], 2.4, INK, .3); dot(hx + cos(t) * q, hy + sin(t) * q, r * .018, i % 2 ? C.sarson : C.red, .35, 1.6); }
  shape([...lft, ...rgt.reverse()], { fill: C.tisi, w: 3, o: .1 }); segs(N.filter((_, i) => i > 1 && i < N.length - 3 && i % 2 === 0).map(([x, y], i) => { const w = r * .055; return [x - w * .8, y, x + w * .8, y - 3]; }), 1.8, C.rice, .3);
  shape([[hx - r * .05, hy - r * .02], [hx - r * .15, hy + r * .015], [hx - r * .05, hy + r * .035]], { fill: C.orange, w: 2.2, o: .2 }); dot(hx, hy, r * .062, C.tisi, .15, 3); eye(hx - r * .008, hy - r * .006, r * .036, 0, -.6);
  return hits;
}

export function tray(R, u, T, s) {
  const L = R.x - 21 * u, Q = R.x + R.w + 21 * u, top = R.y - 13 * u, B = R.y + R.h + 19 * u, cx = (L + Q) / 2;
  const U = d => cr([[L + d, top], [L + d - 1, (top + B) / 2], [L + d + 5 * u, B - 28 * u], [L + d + 34 * u, B - d], [cx, B - d + 3 * u], [Q - d - 34 * u, B - d], [Q - d - 5 * u, B - 28 * u], [Q - d + 1, (top + B) / 2], [Q - d, top]], false, 9), a = U(0), b = U(14 * u);
  const F = Math.round(130 / u); // forearms
  for (const d of [-1, 1]) { const x = d < 0 ? L : Q, y = R.y + R.h * .7; shape(cr([[x - d * 4 * u, y - 15 * u], [x + d * 22 * u, y + 16 * u], [x + d * 30 * u, max(y + 150 * u, s.H + 30)], [x - d * 8 * u, max(y + 150 * u, s.H + 30)], [x - d * 8 * u, y + 30 * u]], true, 5), { fill: '#a8582a', w: 2.8, o: .1 }); for (let i = 0; i < 4; i++) line([[x - d * 8 * u, y + (42 + i * 8) * u], [x + d * 25 * u, y + (36 + i * 8) * u]], 5.6 * u, INK, .2), line([[x - d * 6 * u, y + (42 + i * 8) * u], [x + d * 23 * u, y + (36 + i * 8) * u]], 2.8 * u, [C.red, C.sarson, C.leaf, C.red][i], .2); }
  const heap = max(0, s.heap); shape(cr([[L + 10 * u, top + 4], [cx - R.w * .25, top - 25 * u * heap], [cx, top - 36 * u * heap], [cx + R.w * .25, top - 25 * u * heap], [Q - 10 * u, top + 4]], true, 7), { fill: s.seed === 'til' ? '#fff3da' : s.seed === 'tisi' ? C.brown : '#b86a14', w: 2.4, o: .15 });
  const r = rnd(5), hp = []; for (let i = 0; i < 90; i++) { const x = r() * 2 - 1; hp.push([cx + x * R.w * .45, top + 1 - r() * 32 * u * heap * (1 - x * x)]); } hp.forEach(([x, y], i) => dot(x, y, 2.7 * u, i % 4 ? (s.seed === 'til' ? '#fff' : s.seed === 'tisi' ? '#c9763a' : C.sarson) : s.tossed < 2 ? '#f7dd96' : C.brown, .25, 1.2));
  shape([...a, ...b.slice().reverse()], { fill: C.bamboo, w: 0 }); shape(b.concat([[Q - 14 * u, top]]), { fill: C.rice, w: 0 });
  const w = []; for (let i = 1; i < a.length; i += 2) w.push([a[i][0], a[i][1], b[i][0], b[i][1]]); segs(w, 1.8, INK, .15); for (let q = 1; q < 3; q++) line(a.map((p, i) => [p[0] + (b[i][0] - p[0]) * q / 3, p[1] + (b[i][1] - p[1]) * q / 3]), 1.4, '#a85f10', .2);
  line(a, 3.2); line(b, 2.6); line([[L - 1, top], [L + 15 * u, top]], 3); line([[Q - 15 * u, top], [Q + 1, top]], 3);
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const x = d < 0 ? L : Q, y = R.y + R.h * .7 + (i * 11 - 14) * u; shape(oval(x - d * 5 * u, y, 13 * u, 5.8 * u, 16, d * .12), { fill: '#a8582a', w: 2.2, o: .2 }); dot(x - d * 13 * u, y + d * -.5, 2.6 * u, C.red, .3); }
  return { x: cx, y: top, w: Q - L };
}

export function elephant(R, u, T, s) {
  const pad = 19 * u, L = R.x - pad, Q = R.x + R.w + pad, B = R.y + R.h + 12 * u, gy = B + 34 * u, w = Q - L, cx = (L + Q) / 2, sw = s.still ? 0 : 1, hide = '#ff8a24', dark = '#e2620d';
  [.13, .33, .7, .89].forEach((f, i) => foot(L + w * f, gy, 60 * u, 44 * u, i % 2 ? hide : dark, 0, 3));
  line(cr([[Q - 4 * u, R.y + 40 * u], [Q + 9 * u, R.y + 74 * u], [Q + 6 * u + sin(T * 1.7) * 5 * u * sw, R.y + 118 * u]], false, 7), 6 * u, INK, .1); line(cr([[Q - 4 * u, R.y + 40 * u], [Q + 9 * u, R.y + 74 * u], [Q + 6 * u + sin(T * 1.7) * 5 * u * sw, R.y + 116 * u]], false, 7), 2.6 * u, hide, .1); leaf(Q + 6 * u + sin(T * 1.7) * 5 * u * sw, R.y + 112 * u, PI / 2, 20 * u, 6 * u, INK, .2);
  const top = R.y - 18 * u, my = (top + B) / 2, hb = (B - top) / 2, a = swell(cx, my, w / 2 - 6 * u, hb - 4 * u, 7, 120), c = swell(cx, my, w / 2 - 13 * u, hb - 11 * u, 8, 120);
  shape(swell(cx, my, w / 2, hb, 5.5, 120), { fill: hide, w: 3 }); shape(a, { fill: C.leaf, w: 2.6 }); segs(a.filter((_, i) => i % 2).map((p, i) => { const q = c[i * 2 + 1]; return [p[0], p[1], q[0], q[1]]; }), 2, C.sarson, .15); shape(c, { fill: C.rice, w: 2.6 });
  // fringe of the cloth
  const n = Math.round(w / (17 * u)); for (let i = 1; i < n - 1; i++) { const x = L + (i + .5) * w / n, k = sin(T * 1.5 + i * .5) * 2 * u * sw; line([[x, B - 1], [x + k, B + 9 * u]], 2, INK, .3); dot(x + k, B + 12 * u, 4 * u, BAND[i % 6], .35, 1.8); }
  // head
  const hx = L - 25 * u, hy = R.y + 38 * u + sin(T * 1.1) * 2 * u * sw, r = 37 * u, lift = s.lift, tx = hx - r * .72;
  const tr = cr([[hx - r * .2, hy + r * .25], [tx - 1 * u, hy + r * (1.15 - lift * .5)], [tx - lift * 8 * u, hy + r * (2 - lift * 1.7)], [tx + 9 * u - lift * 20 * u, hy + r * (2.72 - lift * 3.4)], [tx + 23 * u - lift * 26 * u + sin(T * 1.3) * 3 * u * sw, hy + r * (2.42 - lift * 3.9)]], false, 8);
  const tl = [], tr2 = []; tr.forEach(([x, y], i) => { const q = tr[min(i + 1, tr.length - 1)], p = tr[max(i - 1, 0)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, nyy = (q[0] - p[0]) / d, W = r * (.44 - .29 * i / tr.length); tl.push([x + nx * W, y + nyy * W]); tr2.push([x - nx * W, y - nyy * W]); });
  shape([...tl, ...tr2.reverse()], { fill: hide, w: 2.8, o: .1 }); segs(tl.filter((_, i) => i > 9 && i % 3 === 0).map((p, i) => { const q = tr2[tr2.length - 1 - (12 + i * 3)] || p; return [p[0], p[1], q[0], q[1]]; }), 1.6, INK, .3);
  shape(cr([[hx + r * .5, hy - r * .85], [hx, hy - r * 1.08], [hx - r * .6, hy - r * .78], [hx - r * .86, hy], [hx - r * .5, hy + r * .8], [hx + r * .2, hy + r * .95], [hx + r * .9, hy + r * .4], [hx + r * .92, hy - r * .4]], true, 6), { fill: hide, w: 2.8, o: .1 });
  shape(cr([[hx - r * .5, hy + r * .55], [hx - r * .86, hy + r * 1.05], [hx - r * 1.35, hy + r * 1.12], [hx - r * .8, hy + r * .78]], true, 5), { fill: C.rice, w: 2.2, o: .2 });
  for (let i = 0; i < 5; i++) dot(hx - r * (.52 - i * .2), hy - r * (.62 + sin(i / 4 * PI) * .24), 3 * u, i % 2 ? C.rice : C.red, .3, 1.4); at(hx - r * .3, hy - r * .4, 0, 1, () => flower('tisi', 0, 0, 7 * u, 0, .3));
  eye(hx - r * .42, hy + r * .06, 7.5 * u, .1, -.6);
  const fl = sin(T * 2.1) * .1 * sw; at(hx + r * .3, hy - r * .35, fl, 1, () => { shape(cr([[0, 0], [r * .5, -r * .5], [r * 1.08, -r * .2], [r * 1.02, r * .55], [r * .5, r * 1.12], [r * .1, r * .6]], true, 6), { fill: dark, w: 2.8, o: .15 }); shape(cr([[r * .22, r * .02], [r * .52, -r * .24], [r * .88, -r * .04], [r * .8, r * .44], [r * .5, r * .8], [r * .28, r * .45]], true, 6), { fill: C.til, w: 2, o: .2 }); });
  const e = tr[tr.length - 1]; if (s.lift > .3) at(e[0], e[1] - 8 * u, 0, 1, () => flower(s.seed, 0, -6 * u, 15 * u, 0, 0));
  return { x: cx, y: top, w };
}
export function sack(x, y, w, h, kind, o = 0) {
  shape(cr([[x - w * .34, y - h * .8], [x - w * .5, y - h * .4], [x - w * .46, y], [x + w * .46, y], [x + w * .5, y - h * .4], [x + w * .34, y - h * .8]], true, 5), { fill: '#e9c98a', w: 2.4, o }); shape([[x - w * .34, y - h * .8], [x - w * .4, y - h], [x - w * .12, y - h * .9], [x, y - h * 1.02], [x + w * .14, y - h * .9], [x + w * .4, y - h], [x + w * .34, y - h * .8]], { fill: C.red, w: 2, o });
  if (kind === 'til') dot(x, y - h * .4, h * .3, C.rice, o, 1.3); flower(kind, x, y - h * (kind === 'til' ? .42 : .4), h * (kind === 'til' ? .22 : .29), 0, o);
}
export function house(R, u, T, s, showRoof) {
  const L = R.x - 21 * u, Q = R.x + R.w + 21 * u, B = R.y + R.h + 19 * u, top = R.y - 17 * u, cx = (L + Q) / 2, w = Q - L;
  shape([[L - 10 * u, B + 14 * u], [L - 10 * u, B], [Q + 10 * u, B], [Q + 10 * u, B + 14 * u]], { fill: C.brown, w: 2.8 });
  shape([[L, top], [Q, top], [Q, B], [L, B]], { fill: '#c9562b', w: 3 });
  const n = Math.round((B - top) / (20 * u)), sy = (B - top) / n; for (let i = 0; i < n; i++) for (const x of [L + 5.5 * u, Q - 5.5 * u]) { const y = top + (i + .5) * sy; dot(x, y, 4 * u, BAND[(i + (x > cx)) % 6], .2, 1.6); }
  shape([[L + 11 * u, top + 11 * u], [Q - 11 * u, top + 11 * u], [Q - 11 * u, B - 10 * u], [L + 11 * u, B - 10 * u]], { fill: C.rice, w: 2.8, dbl: 6 * u, tick: 6 });
  const m = Math.round(w / (15 * u)); segs(Array.from({ length: m }, (_, i) => [L + (i + .5) * w / m, B - 5 * u, L + (i + .5) * w / m + 5 * u, B - 2 * u]), 2, C.sarson, .3);
  if (!showRoof) return null;
  const rh = min(76 * u, showRoof * .4), y0 = top + 6 * u, y1 = y0 - rh, k = min(w * .2, 80 * u);
  shape([[L - 18 * u, y0], [L + k, y1], [Q - k, y1], [Q + 18 * u, y0]], { fill: '#e0a040', w: 3, o: .1 });
  const v = [], q = Math.round(w / (9 * u)); for (let row = 0; row < 3; row++) for (let i = 0; i <= q; i++) { const f = i / q, ya = y1 + rh * row / 3, yb = ya + rh * .27, X = (y) => { const t = (y - y1) / rh, l = L + k - (k + 18 * u) * t, r2 = Q - k + (k + 18 * u) * t; return l + (r2 - l) * f; }; v.push([X(ya), ya + 3, X(yb), yb]); } segs(v, 1.7, INK, .2);
  shape([[L + k - 6 * u, y1 + 4 * u], [L + k - 6 * u, y1 - 7 * u], [Q - k + 6 * u, y1 - 7 * u], [Q - k + 6 * u, y1 + 4 * u]], { fill: C.red, w: 2.6, o: .15 }); segs(Array.from({ length: 12 }, (_, i) => { const x = L + k + (i + .3) * (w - 2 * k) / 12; return [x, y1 + 2 * u, x + 6 * u, y1 - 5 * u]; }), 1.7, C.rice, .3);
  return { x: cx, y: y1 - 7 * u, l: L + k, r: Q - k };
}
export function parrot(x, y, k, d, T, hop, o = .2) {
  at(x, y - hop * 16 * k, 0, [d * k, k], () => {
    shape(cr([[4, -18], [22, 14], [26, 40], [14, 20], [-4, -4]], true, 6), { fill: C.deep, w: 2.4, o }); segs([[8, -4, 21, 28]], 1.6, C.sarson, o + .2);
    shape(cr([[-6, -52], [10, -46], [17, -26], [10, -4], [-4, 0], [-15, -10], [-17, -30]], true, 6), { fill: C.leaf, w: 2.8, o });
    shape(cr([[2, -38], [15, -30], [16, -12], [6, -4], [0, -20]], true, 6), { fill: C.sarson, w: 2.2, o: o + .1 }); segs([[4, -30, 12, -26], [4, -22, 13, -18], [6, -14, 12, -11]], 1.6, INK, o + .2);
    dot(-9, -53, 13, C.leaf, o, 2.8); line(cr([[-18, -43], [-8, -39], [3, -45]], false, 5), 4, C.red, o + .2); shape(cr([[-20, -59], [-30, -54], [-29, -44], [-23, -47], [-19, -50]], true, 5), { fill: C.red, w: 2.2, o: o + .1 }); eye(-10, -55, 5.2, 0, -.6); segs([[-6, 0, -6, 6], [2, 0, 2, 6]], 3, INK, o);
  });
}
export function fish(x, y, k, a, T, col = C.red, col2 = C.sarson) {
  at(x, y, a, k, () => {
    const w = sin(T * 6) * .35; at(-17, 0, w, 1, () => { shape(cr([[2, 0], [-13, -12], [-9, 0], [-13, 12]], true, 5), { fill: col2, w: 2 }); segs([[-1, 0, -9, -6], [-1, 0, -8, 0], [-1, 0, -9, 6]], 1.2); });
    shape(cr([[20, 0], [9, -10], [-6, -9], [-18, 0], [-6, 9], [9, 10]], true, 6), { fill: col, w: 2.2 }); shape(cr([[2, -10], [-3, -16], [-8, -9]], false, 4), { fill: col2, w: 1.8 });
    segs([[6, -8, 4, 8], [0, -7, -2, 7], [-6, -6, -7, 6]], 1.6, C.rice); dot(12, -2.5, 3.4, '#fff', 0, 1.6); dot(12.8, -2.5, 1.6, INK);
  });
}

// the sun that fills the free wall above a creature
export function sun(x, y, r, T) {
  for (let i = 0; i < 16; i++) at(x, y, i / 16 * TAU + T * .06, 1, () => { G().translate(r * .6, 0); petal(r * (i % 2 ? .4 : .52), r * .11, i % 2 ? C.red : C.orange, .5, .1 + i * .02, 2); });
  dot(x, y, r * .62, C.sarson, 0, 2.6); shape(oval(x, y, r * .46, r * .46, 36), { w: 1.8, o: .1 });
  for (let i = 0; i < 12; i++) at(x, y, i / 12 * TAU - T * .06, 1, () => { G().translate(r * .12, 0); petal(r * .32, r * .07, i % 2 ? C.rice : C.red, .5, .2, 1.6); }); dot(x, y, r * .11, INK, .3);
}
// under the ground line: seeds that sprout and seeds that wait
export function soil(y0, y1, W, u) {
  shape([[-4, y0], [W + 4, y0], [W + 4, y1], [-4, y1]], { fill: '#8a2f1d', w: 2.8 }); const h = y1 - y0, n = Math.round(W / (46 * u)), st = W / n, r = rnd(3);
  segs(Array.from({ length: Math.round(W * h / 420) }, () => { const x = r() * W, y = y0 + 8 + r() * (h - 14); return [x, y, x + 5, y + 1]; }), 1.8, '#b9553a');
  for (let i = 0; i < n; i++) { const x = (i + .5) * st, y = y0 + h * (.36 + (i % 2) * .2), k = KIND[i % 3], q = min(1, h / (56 * u)) * u; line(cr([[x, y], [x + 3 * q, y + 11 * q], [x - 2 * q, y + 21 * q]], false, 4), 2.4 * q, '#ffd9a8'); segs([[x + 2 * q, y + 9 * q, x + 9 * q, y + 14 * q], [x, y + 14 * q, x - 8 * q, y + 18 * q]], 1.6 * q, '#ffd9a8'); if (i % 2 === 0) { line([[x, y], [x, y0]], 3 * q, C.leaf); for (const d of [-1, 1]) leaf(x, y0, d > 0 ? -.7 : PI + .7, 13 * q, 4 * q); } shape(oval(x, y, (k === 'sarson' ? 6 : 8) * q, (k === 'sarson' ? 6 : 4.6) * q, 16, i), { fill: k === 'sarson' ? C.sarson : k === 'tisi' ? '#d98a4a' : C.rice, w: 2 }); }
}
