// The ride: sky, far line, field, scenes, track and train. cam is measured in stops (0 to 6), D is the pixels between two stops.
import * as A from './art.js';
const { f, r, o, ln, at, rnd, lerp, cl, mix, INK, TAU } = A;
const SKY = [ // top and low colour at each stop, and halfway to the next one
  ['#8fdccb', '#d9f4d6'], ['#7fb0c4', '#cfe3e2'], ['#f6b26b', '#ffe3ae'], ['#ffd98f', '#fff3cd'], ['#8fdccb', '#d9f4d6'], ['#ffe0a0', '#fff3cf'], ['#ff9f7d', '#ffdcb0'], ['#d9697a', '#ffb58f'], ['#7d3f63', '#e98a7c'], ['#b55a7c', '#f7a48c'], ['#f08c94', '#ffd9b3'], ['#5a3a78', '#d9738a'], ['#0c3346', '#1f6470']];
const STAGE = [[0, 4.05], [.3, 6], [.5, 7.2], [.72, 8], [1.12, 8.3], [1.35, 9.3], [1.6, 10.4], [1.8, 11.4], [2, 12.3], [2.5, 13.3], [2.8, 14.1], [3, 14.4], [3.4, 15.3], [4, 15.3], [4.5, 15.6], [4.74, 16.05], [5.1, 16.3], [5.3, 17.3], [5.55, 18.4], [5.75, 19.4], [6, 20.3]];
const DIRT = ['#a9603a', '#9b6a35', '#5f8a3a', '#3f7d3a', '#5a9440', '#5d8f3b', '#c08f3e', '#c9964a'];
const stage = u => { if (u <= 0) return 4.05; for (let i = 1; i < STAGE.length; i++) if (u <= STAGE[i][0]) { const a = STAGE[i - 1], b = STAGE[i]; return lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])); } return 20.3; };

export function World(back, front, S) {
  const b = back.getContext('2d'), g = front.getContext('2d'); let W = 0, H = 0, D = 1000, px = 1, G = {}, spr = null, sprPx = 0; const fly = [];
  function size(w, h, map, lite) {
    W = w; H = h; px = Math.min(devicePixelRatio || 1, lite || 2); for (const k of [back, front]) { k.width = Math.round(W * px); k.height = Math.round(H * px); }
    const phone = W < 760 || W < H * .95, tr = phone ? (W < 760 ? cl(H / 860, .56, .84) : 1.2) : cl(H / 720, .7, 1.5);
    D = Math.max(W * 1.3, 820); const rail = H - map - (phone ? 13 : 20), base = rail - (phone ? 74 : 66) * tr;
    G = { phone, tr, rail, base, deep: phone ? cl((H - 560) * .32, 34, W < 760 ? 96 : 150) : H * .2, nose: phone ? W - 12 : W * .93 }; G.hor = base - G.deep;
    if (!spr || Math.abs(sprPx - px) > .01) { spr = A.makeSprites(px * (phone ? 1 : 1.3)); sprPx = px; }
  }
  // where each scene stands and how big it may be, given the board's rectangle
  function place(bd) { const sig = G.phone ? 64 : 90; if (G.phone) { const h = G.base - bd.bottom - 10; const k = Math.min(h / 262, (W - 16) / 372, 1.9); return { x: Math.min(W / 2, W - 8 - 186 * k), k, y: G.base + 5 }; } const left = bd.right + 24, w = W - left - 24; const k = Math.min(w / 380, (G.base - 96) / 276, 1.9); return { x: left + w / 2, k: Math.max(k, .5), y: G.base + 8 }; }
  function sky(u, t) {
    const i = Math.floor(cl(u, 0, 5.999) * 2), q = cl(u, 0, 6) * 2 - i, e = q * q * (3 - 2 * q); let top = mix(SKY[i][0], SKY[i + 1][0], e), low = mix(SKY[i][1], SKY[i + 1][1], e);
    const near = cl(1 - Math.abs(u - 2) * 2.2), h = S.hour; if (near > 0) { const dawn = cl((8.5 - h) / 2.5), dusk = cl((h - 15.5) / 2.5); top = mix(top, dawn > dusk ? '#f7a48c' : '#e9805f', Math.max(dawn, dusk) * near); low = mix(low, '#ffe0a6', Math.max(dawn, dusk) * near); }
    b.fillStyle = top; b.fillRect(0, 0, W, H); const n = 5; for (let k = 0; k < n; k++) { b.fillStyle = mix(top, low, (k + 1) / n); const y = G.hor * (.26 + k * .15); b.beginPath(); b.moveTo(0, H); for (let x = 0; x <= W + 40; x += 40) b.lineTo(x, y + Math.sin(x * .006 + k * 1.7 + u * 1.2) * 9); b.lineTo(W, H); b.fill(); }
    const night = cl((u - 5.2) * 1.6); if (night > 0) { b.globalAlpha = night; for (let k = 0; k < 60; k++) o(b, '#fff6d0', rnd(k) * W, rnd(k + 50) * G.hor * .75, .8 + rnd(k + 9) * 1.3 * (S.still ? .8 : .6 + .4 * Math.sin(t * 2 + k))); b.globalAlpha = 1; }
    const R = G.phone ? 34 : 58; let sx = W * (G.phone ? .82 : .8), sy = G.phone ? 92 : H * .2; if (near > 0) { const d = (h - 6) / 12; sx = lerp(sx, W * lerp(.12, .9, d), near); sy = lerp(sy, G.hor - 10 - Math.sin(d * Math.PI) * (G.hor - (G.phone ? 70 : 120)), near); } if (u > 3.4) sy = lerp(sy, G.hor + R * .15, cl((u - 3.4) * 2)); if (u > 5.1) sy = lerp(sy, G.phone ? 88 : H * .17, cl((u - 5.3) * 1.8));
    if (u < 5.2) o(b, u > 3.4 ? '#ffe08a' : '#fff6cf', sx, sy, R); else { o(b, '#fff6d0', sx, sy, R * .8); o(b, mix(top, low, .25), sx - R * .32, sy - R * .16, R * .7); }
  }
  const far = [['tree', 0], ['glassworks'], ['tree', 1], ['tank'], ['tree', 0], ['house', 0], ['tree', 1], ['tree', 0], ['glassworks'], ['house', 1], ['tree', 0]], mid = [['bitora'], ['house', 0], ['tree', 1], ['bitora'], ['bitora'], ['cyc'], ['tree', 0], ['house', 1], ['bitora']];
  function line(list, p, gap, k, y, X, t, dark) { const off = X * p, n0 = Math.floor((off - 200) / gap), n1 = Math.ceil((off + W + 200) / gap); for (let n = n0; n <= n1; n++) { const m = ((n % list.length) + list.length) % list.length, [w, v] = list[m], x = n * gap + rnd(n) * gap * .4 - off; if (w === 'cyc') { const xx = x + (S.still ? 0 : ((t * 26 * k) % (gap * 5)) - gap * 2.5); at(b, xx, y + 3, k * 1.25, () => A.cyclist(b, t, S.still ? 0 : 1)); } else at(b, x, y, k * (.85 + rnd(n + 5) * .3), () => w === 'tree' ? A.tree(b, v) : w === 'house' ? A.house(b, v) : w === 'bitora' ? A.bitora(b) : w === 'tank' ? A.tank(b) : A.glassworks(b, S.still ? 1 : t, dark)); } }
  function field(u, X, t, clear) {
    const rows = 9, ph = G.phone, ts = i => { const q = i / (rows - 1); return { q, y: G.hor + 4 + (G.deep + 2) * Math.pow(q, 1.25), k: lerp(ph ? .3 : .42, ph ? .62 : 1.02, q), p: lerp(.34, .95, q) }; };
    b.fillStyle = mix(DIRT[Math.floor(stage(u)) % 8], DIRT[Math.floor(stage(u) + .5) % 8], .5); b.fillRect(0, G.hor, W, H - G.hor);
    for (let i = 0; i < rows; i++) {
      const { q, y, k, p } = ts(i), cw = 48, off = X * p, y1 = i < rows - 1 ? ts(i + 1).y : G.base + 26;
      const cell = n => Math.floor(stage(u + (n * cw - off - W / 2) / D * .22 + (rnd(Math.floor(n / 6) + i * 31) - .5) * .05)) % 8;
      for (let n = Math.floor(off / cw), st = cell(n); n * cw - off < W;) { // cells in the same stage are stamped as one piece
        const x = n * cw - off, m0 = ((n % 10) + 10) % 10; let m = 1, nx = cell(n + 1); while (nx === st && m0 + m < 10) { m++; nx = cell(n + m); }
        b.fillStyle = DIRT[st]; b.fillRect(x, y - 1, cw * m + 1, y1 - y + 2); const im = spr.strip[st], sc = im.width / im.w, h = 60 * k * (ph ? 1.1 : 1.25);
        if (i < rows - 2) b.drawImage(im, m0 * 48 * sc, 0, 48 * m * sc, im.height, x, y - h + 3, cw * m + .6, h); n += m; st = nx; }
      if (i >= rows - 3) { const sp = (ph ? 17 : 24) * lerp(.9, 1.1, q); for (let n = Math.floor(off / sp) - 2; n * sp - off < W + 40; n++) { const x = n * sp - off + rnd(n + i * 9) * 8; let near = 0; for (const c of clear) near = Math.max(near, cl(1 - (Math.abs(x - c.x) - c.r) / 46)); if (near > .5) continue; const st = Math.floor(stage(u + (x - W / 2) / D * .22 + (rnd(n + i) - .5) * .06)) % 8, im = spr.one[st] && spr.one[st][Math.floor(rnd(n + i * 3) * 3)]; if (!im) { if (rnd(n) > .5) o(b, '#8a4f31', x, y, 7, 2.4); continue; } const kk = k * (ph ? .82 : 1) * (.88 + rnd(n * 3 + i) * .28), a = S.sway * Math.sin(t * 1.4 + x * .012 + i) * .045 - S.lean * .05; b.save(); b.translate(x, y + 6); b.transform(1, 0, a, 1, 0, 0); b.scale(kk, kk); b.drawImage(im, -48, -110, 96, 112); b.restore(); } }
    }
  }
  const sc = [A.stationHouse, A.sowScene, A.bloomScene, A.cutScene, A.pressScene, A.goodsScene, A.askScene];
  const carts = i => { // what the wagons carry when the train leaves stop i
    const c = g, bee = (c0) => () => { for (let k = 0; k < 2; k++) at(c, -92 + k * 54, -34, .92, () => A.beeBox(c, c0[k])); }, sh = () => { for (let k = 0; k < 4; k++) at(c, -100 + k * 24, -26, .7, () => A.sheaf(c)); }, sk = () => { for (let k = 0; k < 3; k++) at(c, -96 + k * 32, -30, .78, () => A.sack(c)); }, bt = () => { for (let k = 0; k < 5; k++) at(c, -100 + k * 18, -34, .84, () => A.bottle(c)); }, tn = () => { for (let k = 0; k < 3; k++) at(c, -96 + k * 32, -34, .84, () => A.tin(c)); };
    return [[null, null], [sk, sk], [bee(['#2d8fc4', '#f07a4a']), sk], [sh, bee(['#f07a4a', '#0e8f7a'])], [bt, tn], [null, null], [null, null]][i];
  };
  function order(w) { // the packs chosen at the goods shed, laid out over the wagons
    const all = []; for (const k of ['bottle', 'tin', 'sack']) for (let i = 0; i < S.order[k]; i++) all.push(k); const per = w === 0 ? all.slice(0, 12) : all.slice(12, 24); per.forEach((k, i) => { if (S.toss > 0 && w === (all.length > 12 ? 1 : 0) && i === per.length - 1) return; const row = Math.floor(i / 6), sl = i % 6; at(g, -106 + sl * 17.6 + row * 6, -34 - row * 25, .66, () => A.PACK[k](g)); });
  }
  function draw(u, t, dt, boards, opt = {}) {
    const X = u * D, set = c => { c.setTransform(px, 0, 0, px, 0, 0); }; set(b); set(g); g.clearRect(0, 0, W, H); const dark = u > 4.9;
    sky(u, t); line(far, .12, G.phone ? 118 : 190, G.phone ? .42 : .8, G.hor + 5, X, t, dark); line(mid, .3, G.phone ? 150 : 250, G.phone ? .46 : .82, G.hor + 7, X, t, dark);
    const live = [], clear = []; for (let i = 0; i < 7; i++) { if (Math.abs(i - u) * D > W * 1.1) continue; const P = opt.place || place(boards[i]); const x = P.x + (i - u) * D; live.push([i, x, P]); clear.push({ x, r: 172 * P.k }); }
    field(u, X, t, clear);
    if (u > 5.3) { b.fillStyle = `rgba(8,34,52,${cl((u - 5.3) * 1.4) * .36})`; b.fillRect(0, G.hor - 2, W, H); }
    const rain = cl(1 - Math.abs(u - .72) * 5); // the monsoon passes between two stops
    for (const [i, x, P] of live) at(b, x, P.y, P.k, () => sc[i](b, t, S));
    if (rain > 0) { b.fillStyle = `rgba(38,70,92,${rain * .34})`; b.fillRect(0, 0, W, H); b.strokeStyle = `rgba(235,250,255,${rain * .75})`; b.lineWidth = 1.4; b.beginPath(); for (let i = 0; i < 130; i++) { const y = (rnd(i) * H + t * 900) % (H + 40) - 20, x = (rnd(i + 9) * (W + 200) - y * .24) % (W + 60); b.moveTo(x, y); b.lineTo(x - 5, y + 20); } b.stroke(); }
    // birds let loose by the horn
    for (let i = fly.length - 1; i >= 0; i--) { const q = fly[i]; q.a += dt; if (q.a < 0) continue; const x = q.x + q.vx * q.a, y = q.y + q.vy * q.a + Math.sin(q.a * 3 + q.s) * 9; if (x > W + 120 || x < -120 || y < -120) { fly.splice(i, 1); continue; } at(b, x, y, q.k * Math.sign(q.vx), () => q.big ? A.sarus(b, q.a + q.s, 0, 1) : A.parrot(b, q.a + q.s), -.12); }
    // track, masts, train
    const tr = G.tr, y = G.rail, wire = -118; g.fillStyle = '#b9a48b'; g.beginPath(); g.moveTo(0, y - 3); g.lineTo(W, y - 3); g.lineTo(W, H); g.lineTo(0, H); g.fill(); for (let n = Math.floor(X / 9); n * 9 - X < W; n++) o(g, rnd(n) > .5 ? '#9c8771' : '#d2c0a8', n * 9 - X, y + 3 + rnd(n + 3) * 10, 3.4, 2.4);
    for (let n = Math.floor(X / 26); n * 26 - X < W + 26; n++) r(g, '#6d6660', n * 26 - X, y + 1, 15, 5, 1); r(g, '#4b4a4f', 0, y - 2, W, 3); r(g, '#e8e4dc', 0, y - 3, W, 1.2);
    if (!opt.bare) { const mg = Math.max(D / 2, 420); for (let n = Math.floor(X / mg) - 1; n * mg - X < W + 200; n++) { const x = n * mg - X + mg * (G.phone ? .52 : .47); ln(g, '#8c9798', 3.4 * tr, x, y, x, y - 142 * tr); ln(g, '#8c9798', 2 * tr, x, y - 134 * tr, x - 34 * tr, y - 124 * tr, x, y - 118 * tr); r(g, A.BOARD, x - 5 * tr, y - 62 * tr, 10 * tr, 13 * tr, 1); } ln(g, 'rgba(60,60,66,.75)', 1.4, 0, y + wire * tr, W, y + wire * tr); }
    const nose = opt.nose || G.nose, bob = S.still ? 0 : Math.sin(t * 17) * S.speed * .8, a = X / (11 * tr); at(g, nose, y - 1, tr, () => { const i = opt.cargo ?? Math.round(cl(u, 0, 6)); g.save(); g.translate(0, bob); A.loco(g, a, wire + 1 - bob, dark); g.restore(); const cs = carts(i), n = Math.ceil(nose / tr / A.WAG); for (let w = 0; w < n; w++) { g.save(); g.translate(-A.LOCO - 6 - w * (A.WAG + 6), S.still ? 0 : Math.sin(t * 17 + w + 1) * S.speed * .8); ln(g, '#2b2622', 4, 0, -14, 8, -14); A.wagon(g, a + w, i >= 5 ? () => order(w) : cs[w % 2], ['#0e7c6b', '#c65a36', '#2d5f9a'][w % 3]); g.restore(); } });
    if (S.toss > 0 && S.tossed) { const P = live.find(v => v[0] === 5); if (P) { const q = 1 - S.toss, [px0, py0] = A.PILE[S.tossed], x0 = P[1] + px0 * P[2].k, y0 = P[2].y + py0 * P[2].k, n = S.order.bottle + S.order.tin + S.order.sack, w = n > 12 ? 1 : 0, sl = (n - 1) % 12, x1 = nose + tr * (-A.LOCO - 6 - w * (A.WAG + 6) - 106 + (sl % 6) * 17.6 + Math.floor(sl / 6) * 6), y1 = y - tr * (34 + Math.floor(sl / 6) * 25); at(g, lerp(x0, x1, q), lerp(y0, y1, q) - Math.sin(q * Math.PI) * 74 * P[2].k, lerp(P[2].k, .66 * tr, q), () => A.PACK[S.tossed](g), Math.sin(q * Math.PI) * .7); } }
    if (!opt.bare) { const p = 1.25, sp = G.phone ? 92 : 120, k = G.phone ? .34 : .52, st = Math.floor(stage(u)) % 8; if (spr.one[st]) for (let n = Math.floor(X * p / sp) - 1; n * sp - X * p < W + 60; n++) { const x = n * sp - X * p + rnd(n) * sp * .6, im = spr.one[st][Math.floor(rnd(n + 2) * 3)]; g.save(); g.translate(x, H - (H - y) + (G.phone ? 16 : 26)); g.transform(1, 0, S.sway * Math.sin(t * 1.6 + n) * .06 - S.lean * .1, 1, 0, 0); g.scale(k, k); g.drawImage(im, -48, -110, 96, 112); g.restore(); } }
  }
  function flush() { const n = G.phone ? 9 : 14; for (let i = 0; i < n; i++) fly.push({ x: W * (.25 + rnd(i) * .7), y: G.base - rnd(i + 3) * G.deep, vx: (rnd(i + 5) > .35 ? 1 : -1) * (90 + rnd(i + 7) * 90), vy: -(70 + rnd(i + 11) * 90), a: -rnd(i) * .5, s: i, k: (G.phone ? .62 : 1) * (.8 + rnd(i + 2) * .4) }); }
  function lift(x, y, k) { fly.push({ x, y, vx: 70, vy: -46, a: 0, s: 0, k, big: 1 }, { x: x + 50 * k, y: y - 20 * k, vx: 78, vy: -56, a: -.35, s: 2, k, big: 1 }); }
  return { size, place, draw, flush, lift, get D() { return D; }, get G() { return G; } };
}
