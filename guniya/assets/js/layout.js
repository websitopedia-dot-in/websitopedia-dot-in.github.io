// Puts standard furniture into a room of any size (cm) and says what fits. Clearances follow common space-planning guides (see README).
// cut: 1 = on the near side of the room, so it is behind you when you look at the main wall. src/test/layout.mjs checks every size.
import { ROOMS } from './rooms.js?v=3';
const cm = v => `${Math.round(v / 5) * 5} cm`, mt = v => v >= 200 ? `${(v / 100).toFixed(1)} m` : cm(v), IT = (t, i) => ({ t, x: 0, y: 0, z: 0, d: 2, h: 1, ...i });
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
// a table for six, its short end towards you, three chairs on each side: 230 cm wide with the chairs pulled out
const dining = (x, y, cut) => [IT('dining', { x: x + 70, y, w: 90, h: 75, d: 170, cut }), ...[8, 62, 116].flatMap(k => [IT('chair', { x: x + 28, y: y + k, w: 45, h: 80, d: 46, flip: 1, cut }), IT('chair', { x: x + 157, y: y + k, w: 45, h: 80, d: 46, cut })])];
// two armchairs facing each other over a small table: 270 x 100
const pair = (x, y, cut) => [IT('rug', { x: x + 20, y: y + 2, w: 230, d: 100, v: 'stripe', cut }), IT('armchair', { x, y: y + 11, w: 80, h: 80, d: 78, flip: 1, cut }), IT('sidetable', { x: x + 115, y: y + 30, w: 40, h: 50, d: 40, cut }), IT('armchair', { x: x + 190, y: y + 11, w: 80, h: 80, d: 78, cut })];
const L = {
  living(W, D) {
    const it = [], say = [], behind = ['television'], eat = W >= 640, z0 = eat ? 250 : 0, seat = W - z0, ell = seat >= 470, sw = ell ? 240 : W >= 340 ? 220 : 160, far = D >= 545, y0 = far ? D - 430 : 4, wall = !far && seat >= 550;
    const tw = W >= 340 ? 150 : 120, c = Math.min(z0 + (seat - (wall ? 150 : 0)) / 2, W - 104 - tw / 2), x = Math.max(6, c - sw / 2);
    if (far) { const bw = lim(Math.floor((seat - 60) / 47) * 47, 94, 235); it.push(IT('bookcase', { x: c - bw / 2 < z0 + 6 ? z0 + 6 : c - bw / 2, w: bw, h: 240, d: 35, rows: 5, cols: bw / 47, lo: 58 })); }
    else it.push(IT('art', { x: x + sw / 2 - 48, z: 122, w: 96, h: 100, v: 1 }));
    if (eat) { it.push(...dining(8, lim(D / 2 - 85, 40, 130)), IT('pendant', { x: 101, y: lim(D / 2 - 85, 40, 130) + 65, z: 160, w: 44, h: 114, d: 40, sh: 22 })); }
    it.push(IT('sofa', { x, y: y0, w: sw, h: 80, d: 90, n: sw > 200 ? 3 : 2, pil: sw > 200 ? [[24, 'acc', 0, -7], [52, 'wall', 26, 6], [150, 'acc', 14, 5]] : [[22, 'acc', 0, -6], [98, 'wall', 26, 6]] }));
    say.push(ell && D - y0 >= 320 ? 'an L-shaped sofa' : `a ${sw > 200 ? 'three' : 'two'}-seat sofa`);
    const room = D - y0 - 90 - 40; // sofa to television
    if (ell && room >= 190) it.push(IT('chaise', { x: x + sw - 82, y: y0 + 88, w: 82, h: 43, d: 72 }));
    if (room >= 185) { const tx = ell ? x + 28 : x + sw / 2 - 50; it.push(IT('rug', { x: x - 12, y: y0 + 74, w: sw + 24, d: Math.min(200, room - 60) }), IT('coffee', { x: tx, y: y0 + 134, w: 100, h: 38, d: 55 })); say.push('a coffee table'); }
    const L1 = x - z0, R1 = W - (wall ? 146 : 0) - x - sw; if (room >= 185) { if (ell && L1 >= 96) { it.push(IT('armchair', { x: x - 92, y: y0 + 122, w: 80, h: 80, d: 78, flip: 1 })); say.push('an armchair'); } else if (!ell && W - x - sw >= 104) { it.push(IT('armchair', { x: x + sw + 16, y: y0 + 134, w: 80, h: 80, d: 78 })); say.push('an armchair'); } }
    if (wall) it.push(IT('bookcase', { x: W - 146, w: 141, h: 240, d: 35, rows: 5, cols: 3, lo: 58 })); if (wall || far) say.push('a bookcase'); if (eat) say.push('a dining table for six');
    if (!eat && !far && x >= 84) it.push(IT('plant', { x: x - 78, y: 14, w: 66, h: 140, d: 56, seed: 21, m: 'linen' }));
    if (!far && R1 >= 40) it.push(IT('pendant', { x: x + sw + 3, y: 30, z: 150, w: 34, h: 124, d: 34, sh: 34, v: 'globe' })); const fl = far && W - x - sw >= 50; if (fl) it.push(IT('floorlamp', { x: x + sw + 6, y: y0 + 10, w: 40, h: 160, d: 40 }));
    it.push(IT('tv', { x: c - tw / 2, y: D - 40, w: tw, d: 40, cut: 1 }));
    const lamps = []; if (!far && R1 >= 40) lamps.push({ x: x + sw + 20, z: 165, y: 45, r: 260 }); if (fl) lamps.push({ x: x + sw + 26, z: 142, y: y0 + 30, r: 260 }); if (eat) lamps.push({ x: 123, z: 160, y: lim(D / 2 - 85, 40, 130) + 85, r: 220 }); if (!lamps.length) { it.push(IT('pendant', { x: W - 40, y: 30, z: 150, w: 34, h: 124, d: 34, sh: 34, v: 'globe' })); lamps.push({ x: W - 23, z: 165, y: 45, r: 260 }); }
    return { it, say, behind, tail: `The television is ${mt(room)} from the sofa${room < 170 ? ', so a small screen suits it' : ''}.`, vars: 'living', lamps };
  },
  bedroom(W, D) {
    const it = [], say = [], behind = [], bw = W >= 330 ? 180 : W >= 290 ? 150 : 90, one = bw === 90, wd = lim(D - 60 - 105, 0, 260), ward = wd >= 100 && W - bw >= (one ? 160 : 210), W1 = ward ? W - 60 : W, wide = W >= 560;
    const x = one ? 6 : Math.min(D < 296 ? W - 98 - bw : W, wide ? W1 - 100 - bw : ward ? Math.max(60, Math.min((W1 - bw) / 2, W1 - 90 - bw)) : (W - bw) / 2), l = x, r = W1 - x - bw;
    const hx = Math.max(0, x - 12); it.push(IT('headboard', { x: hx, y: 0, w: x + bw + 12 - hx, h: 112, d: 5, n: one ? 2 : 3 }), IT('art', { x: x + bw / 2 - (one ? 32 : 45), z: 148, w: one ? 64 : 90, h: one ? 80 : 66, v: 3 }));
    if (!one && D >= 350) it.push(IT('rug', { x: x - 30, y: 125, w: bw + 60, d: Math.min(150, D - 220), v: 'stripe' }));
    it.push(IT('pillows', { x, y: 10, z: 56, w: bw, h: 38, d: 18, one }), IT('bed', { x, y: 6, w: bw, h: 60, d: 205, one })); say.push(`a ${bw} cm wide bed`);
    const lamps = [], tab = (q, g) => { it.push(IT('night', { x: q, y: 6, w: 44, h: 52, d: 40, g }), IT('pendant', { x: q + 8, y: 8, z: 122, w: 28, h: 152, d: 28, sh: 26, v: 'cone' })); lamps.push({ x: q + 22, z: 122, y: 22, r: 190 }); }; if (l >= 50) tab(x - 47); if (r >= 50) tab(x + bw + 3, 1);
    if (ward) { it.push(IT('wardrobe', { x: W - 60, y: 60, w: 60, h: 240, d: wd })); say.push('a wardrobe on the side wall'); }
    if (wide) { it.push(IT('desk', { x: 24, w: 150, h: 75, d: 60 }), IT('laptop', { x: 62, y: 18, z: 75, w: 36, h: 25, d: 26 }), IT('chairback', { x: 56, y: 66, w: 48, h: 84, d: 48, c: 'acc' }), IT('shelf', { x: 24, z: 160, w: 150, h: 30, d: 24, b: .55, seed: 31 })); say.push('a desk'); }
    else if (!one && l >= 170) { it.push(IT('armchair', { x: 14, y: 14, w: 80, h: 80, d: 78, flip: 1 })); say.push('an armchair'); }
    const foot = D - 211;
    if (D >= 545 && W >= 390) { it.push(...pair(lim(x + bw / 2 - 135, 12, W - 390), D - 210 - (W >= 480 ? 60 : 30), 1)); say.push('two armchairs'); behind.push('armchairs'); }
    else if (D >= 400 && !one) { const q = Math.min(150, W - 120); it.push(IT('tv', { x: lim(x + bw / 2 - q / 2, 6, W - 108 - q), y: D - 40, w: q, d: 40, cut: 1 })); say.push('a television unit'); behind.push('television unit'); }
    if (one && D >= 420) { it.push(IT('desk', { x: 8, y: D - 60, w: 140, h: 75, d: 60, cut: 1 }), IT('chairfar', { x: 54, y: D - 116, w: 48, h: 84, d: 48, c: 'acc', cut: 1 })); say.push('a desk'); behind.push('desk'); }
    return { it, say, behind, tail: `${one ? `${mt(r)} is left beside the bed` : `${mt(Math.min(l, r))} is left on the narrower side of the bed`} and ${mt(foot)} at its foot.` + (ward ? '' : ' A wardrobe would need a wider room.'), vars: 'bedroom', lamps };
  },
  kitchen(W, D) {
    const it = [], n = lim(Math.ceil((W - 470) / 74), 1, 3), b = W - n * 74, hx = Math.round(Math.max(b * .5, 118)), say = ['a sink and a hob on one counter', n > 1 ? `${['two', 'three'][n - 2]} tall units` : 'a tall unit'], behind = [], u = [], left = hx - 10; const n1 = Math.max(1, Math.round(left / 58)); for (let k = 0; k < n1; k++)u.push(left / n1); u.push(90); const rest = b - left - 90; if (rest > 8) { const n2 = Math.max(1, Math.round(rest / 58)); for (let k = 0; k < n2; k++)u.push(rest / n2); }
    const sink = Math.max(14, Math.min(48, left / 2 - 27)), win = Math.min(100, left - 26);
    it.push(IT('tiles', { x: 0, z: 88, w: b, h: 98, p: 'stack', o: 1 }), IT('window', { x: Math.max(12, sink + 27 - win / 2), z: 112, w: win, h: 108, n: 2 }), IT('hood', { x: hx - 10, z: 152, w: 90, h: 44, d: 50 }), IT('base', { x: 0, w: b, h: 88, d: 60, u, sink, hob: hx }), IT('tap', { x: sink + 14, y: 6, z: 88, w: 20, h: 28, d: 6 }), IT('hob', { x: hx, y: 10, z: 88, w: 70, h: 21, d: 40 })); for (let k = 0; k < n; k++)it.push(IT('tall', { x: b + k * 74, w: 74, h: 230, d: 62, v: k === 1 ? 'oven' : '' }));
    const lamps = [{ x: hx + 35, z: 152, y: 40, r: 210 }]; if (rest >= 95) { it.push(IT('wallcab', { x: hx + 88, z: 186, w: b - hx - 88, h: 78, d: 34, n: Math.max(2, Math.round((b - hx - 88) / 58)) })); say.push('wall cabinets'); lamps.push({ x: (hx + 88 + b) / 2, z: 186, y: 34, r: 190 }); if (rest >= 110) it.push(IT('shelf', { x: hx + 92, z: 138, w: b - hx - 96, h: 27, d: 20, v: 'jars' })); }
    let tail;
    if (D >= 340 && W >= 330) { const iw = lim(W - 200, 130, 240), ix = Math.max(100, (W - iw) / 2), eat = D >= 515; it.push(IT('nearcounter', { x: ix, y: 182, w: iw, d: 80, v: 'prep', cut: 1 })); say.push('an island'); behind.push('island');
      if (eat) { it.push(...dining(lim(W / 2 - 115, 0, W - 230), D - 185, 1)); say.push('a dining table for six'); behind.push('dining table'); if (D - 185 - 262 < 60) it.find(i => i.t === 'nearcounter').d = 70; }
      else for (let k = 0; k < Math.floor(iw / 62); k++)it.push(IT('stool', { x: ix + (iw - Math.floor(iw / 62) * 62) / 2 + k * 62 + 13, y: 270, w: 36, h: 65, d: 36, cut: 1 }));
      tail = `The gap between the counter and the island is ${cm(122)}, enough for two people to cook.`; }
    else { const near = D <= 310, gap = near ? D - 120 : 150, w2 = Math.min(near ? W : W - 90, 300); it.push(IT('nearcounter', { x: 0, y: 60 + gap, w: w2, d: 60, v: 'prep', cut: 1 })); say.push('a second counter opposite'); behind.push('second counter'); tail = `The gap between the two counters is ${cm(gap)}, enough for two people to cook.`; if (D - 120 - gap >= 200) { it.push(...dining((W - 230) / 2, D - 180, 1)); say.push('a dining table for six'); behind.push('dining table'); } }
    return { it, say, behind, tail, vars: 'kitchen', lamps };
  },
  study(W, D) {
    const it = [], behind = [], bk = W >= 420, dw = W >= 520 ? 200 : 170, say = [`a ${cm(dw)} wide desk`, 'shelves above it'], x = 14;
    it.push(IT('block', { x: 0, z: 0, w: x + dw + 14, h: 280 }), IT('window', { x: x + dw + 34, z: 92, w: 56, h: 135, n: 1, bar: 40 }));
    it.push(IT('shelf', { x, z: 212, w: dw, h: 30, d: 24, b: .6, seed: 31 }), IT('shelf', { x, z: 172, w: dw, h: 30, d: 24, b: .5, seed: 44 }), IT('pinboard', { x: x + dw / 2 - 58, z: 100, w: 116, h: 60 }), IT('desk', { x, w: dw, h: 75, d: 60 }), IT('desklamp', { x: x + 8, y: 16, z: 75, w: 46, h: 44, d: 20 }), IT('laptop', { x: x + dw / 2 - 18, y: 18, z: 75, w: 36, h: 25, d: 26 }), IT('chairback', { x: x + dw / 2 - 24, y: 66, w: 48, h: 84, d: 48 }));
    if (bk) { const from = x + dw + 112, n = lim(Math.floor((W - from - 6) / 50), 2, 7); it.push(IT('bookcase', { x: W - 6 - n * 50, w: n * 50, h: 240, d: 35, rows: 5, cols: n, lo: 58, seed: 2 })); say.push(n > 3 ? 'a wall of books' : 'a bookcase'); }
    else if (W - x - dw >= 90) it.push(IT('plant', { x: x + dw + 32, y: 12, w: 56, h: 88, d: 50, seed: 33, m: 'acc' }));
    if (D >= 365 && W >= 390) { const deep = D >= 520 && W >= 500; if (deep) it.push(IT('sofa', { x: lim((W - 100) / 2 - 80, 10, W - 270), y: D - 96, w: 160, h: 80, d: 90, n: 2, cut: 1, turn: 1 }), IT('rug', { x: lim((W - 100) / 2 - 110, 8, W - 330), y: D - 260, w: 220, d: 170, v: 'stripe', cut: 1 }), IT('coffee', { x: lim((W - 100) / 2 - 50, 40, W - 270), y: D - 196, w: 100, h: 38, d: 55, cut: 1 })); else it.push(...pair(lim((W - 100) / 2 - 135, 8, W - 380), D - 118, 1)); say.push(deep ? 'a sofa' : 'two armchairs'); behind.push(deep ? 'sofa' : 'armchairs'); }
    else if (D >= 365) { it.push(IT('armchair', { x: 14, y: D - 96, w: 80, h: 80, d: 78, flip: 1, cut: 1 }), IT('sidetable', { x: 104, y: D - 76, w: 36, h: 50, d: 36, cut: 1 })); say.push('an armchair'); behind.push('armchair'); }
    const clear = Math.min(D, ...it.filter(i => i.cut && i.t !== 'rug').map(i => i.y)) - 114;
    return { it, say, behind, tail: `${mt(clear)} stays open behind the desk chair.`, vars: 'study', lamps: [{ x: 41, z: 98, y: 30, r: 230 }, ...(bk ? [] : [])] };
  }
};
const door = (type, W, D) => type === 'kitchen' ? [{ s: 'l', at: 78, len: 90 }] : [{ s: 'b', at: W - 96, len: 85 }];
export const and = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
export function layout(type, W, D) {
  const q = L[type](W, D), v = ROOMS[q.vars];
  return { def: { id: 'own', type: v.type, W, H: 274.32, D, floorP: v.floorP, vars: v.vars, items: q.it, lamps: q.lamps, doors: door(type, W, D), labels: [], dims: {} }, text: `There is space for ${and(q.say)}. ${q.tail}`, behind: q.behind.length ? `The ${and(q.behind)} ${q.behind.length > 1 || /s$/.test(q.behind[0]) ? 'are' : 'is'} behind you.` : '' };
}
