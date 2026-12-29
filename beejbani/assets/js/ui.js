// Pages, choices, words and the painting loop.
import { INK, C, TAU, clamp, ease, rnd, use, setD, getD, shape, line, segs, dot, at, oval, cr, leaf, petal, flower, stand, fresh } from './draw.js?v=1';
import * as K from './creatures.js?v=1';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], { sin, cos, PI, min, max, abs, floor, random } = Math;
const qs = new URLSearchParams(location.search), root = document.documentElement, cv = $('#c'), g = cv.getContext('2d'), IDS = ['home', 'seeds', 'year', 'clean', 'order', 'ask'];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), isStill = () => qs.has('still') || calm.matches;
use(g);
const L = { en: {
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], letters: [...'JFMAMJJASOND'],
  name: { sarson: 'sarson', tisi: 'tisi', til: 'til' },
  info: {
    'sarson-flower': 'Sarson is mustard. Four petals in a cross, and the field turns yellow about two months after sowing.', 'sarson-pod': 'A thin pod that splits in two. We cut when about 75 in 100 pods have turned brown and yellow.', 'sarson-seed': 'Round and tiny, brown or yellow. It goes into the soil in the second half of October.',
    'tisi-flower': 'Tisi is linseed. New flowers open early each morning and drop their petals by midday. Tap the flower.', 'tisi-pod': 'A round pod with five parts, cut open here. A full one holds ten seeds, but six to eight is usual.', 'tisi-seed': 'Flat and shiny, mostly brown, sometimes yellow. The stem has a use too: linen is made from its fibre.',
    'til-flower': 'Til is sesame. Small bells, white to pale pink, hang where each leaf meets the stem.', 'til-pod': 'It opens at the tip as it dries and spills its seed, so we cut while the lowest pods are lemon yellow.', 'til-seed': 'Small and flat. Krishna, a variety listed for Bihar, has black seed. Others are white or brown.' },
  stage: ['not in the field', 'being sown', 'leafy and green', 'in flower', 'pods filling', 'cut and dried'],
  beat: { sarson: 'The dried plants are beaten until the pods let go of the seed.', tisi: 'Bundles dry for 4 to 5 days, then they are beaten.', til: 'Well dried plants are beaten gently with sticks.' },
  toss: ['Toss the tray', 'Toss again', 'Once more', 'Last toss', 'Start a new lot'], tossed: ['Seed, straw and dust are all mixed up.', 'The big straw flies off first.', 'Now the empty pods go.', 'Only a little dust is left.', 'Ready for the sack.'],
  sacks: (n, kg) => `<b>${n} ${n === 1 ? 'sack' : 'sacks'}</b>${(n * kg).toLocaleString('en-IN')} kg in all`, copy: 'Copy order', copied: 'Copied. Paste it in WhatsApp.', nosend: 'Nothing is sent from here.', failed: 'Could not copy. Please note it down.',
  order: (n, kg, s) => `Namaste Beejbani, I would like ${n} ${n === 1 ? 'sack' : 'sacks'} of ${s}, ${kg} kg each (${n * kg} kg in all). Please tell me your price.`,
  ask: { sell: s => `I grow ${s}. When can I bring my seed?`, buy: s => `I want to buy ${s}. What do you have in store?`, see: () => 'I want to see the fields. Which day suits you?' }, copy2: 'Copy this message' },
hi: {
  months: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], letters: ['ज', 'फ़', 'मा', 'अ', 'म', 'जू', 'जु', 'अ', 'सि', 'अ', 'न', 'दि'],
  name: { sarson: 'सरसों', tisi: 'तीसी', til: 'तिल' },
  info: {
    'sarson-flower': 'सरसों के फूल में चार पंखुड़ियाँ होती हैं। बुवाई के लगभग दो महीने बाद पूरा खेत पीला हो जाता है।', 'sarson-pod': 'पतली फली, जो दो हिस्सों में खुलती है। सौ में लगभग 75 फलियाँ भूरी-पीली हों, तब कटाई करते हैं।', 'sarson-seed': 'गोल और बहुत छोटा दाना, भूरा या पीला। अक्टूबर के दूसरे पखवाड़े में बोया जाता है।',
    'tisi-flower': 'तीसी यानी अलसी। नया फूल सुबह-सुबह खुलता है और दोपहर तक पंखुड़ियाँ गिरा देता है। फूल को छूकर देखिए।', 'tisi-pod': 'गोल फली के पाँच हिस्से, यहाँ काटकर दिखाए हैं। भरी फली में दस दाने होते हैं, आम तौर पर छह से आठ।', 'tisi-seed': 'चपटा और चमकीला, ज़्यादातर भूरा, कभी पीला। डंठल भी काम का है: उसके रेशे से लिनन बनता है।',
    'til-flower': 'छोटी घंटियाँ, सफ़ेद से हल्की गुलाबी। हर पत्ती और तने के जोड़ पर लटकती हैं।', 'til-pod': 'सूखने पर सिरे से खुलती है और दाने बिखेर देती है। इसलिए सबसे नीचे की फलियाँ नींबू जैसी पीली हों, तभी काटते हैं।', 'til-seed': 'छोटा और चपटा। बिहार के लिए बताई गई कृष्णा किस्म का दाना काला है। बाकी सफ़ेद या भूरे होते हैं।' },
  stage: ['खेत में नहीं', 'बुवाई चल रही है', 'हरी पत्तियाँ', 'फूल खिले हैं', 'फलियाँ भर रही हैं', 'कटाई और सुखाई'],
  beat: { sarson: 'सूखे पौधों को पीटते हैं, जब तक फलियाँ दाना न छोड़ दें।', tisi: 'गट्ठर 4 से 5 दिन सूखते हैं, फिर पीटे जाते हैं।', til: 'अच्छी तरह सूखे पौधों को डंडे से हल्के-हल्के पीटते हैं।' },
  toss: ['सूप फटकिए', 'फिर फटकिए', 'एक बार और', 'आख़िरी बार', 'नया ढेर लीजिए'], tossed: ['दाना, भूसा और धूल, सब मिला हुआ है।', 'सबसे पहले बड़ा भूसा उड़ता है।', 'अब ख़ाली फलियाँ गईं।', 'बस थोड़ी धूल बची है।', 'बोरी में भरने को तैयार।'],
  sacks: (n, kg) => `<b>${n} ${n === 1 ? 'बोरी' : 'बोरियाँ'}</b>कुल ${(n * kg).toLocaleString('en-IN')} किलो`, copy: 'ऑर्डर कॉपी करें', copied: 'कॉपी हो गया। WhatsApp में चिपकाइए।', nosend: 'यहाँ से कुछ भेजा नहीं जाता।', failed: 'कॉपी नहीं हुआ। कृपया लिख लीजिए।',
  order: (n, kg, s) => `नमस्ते बीजबनी, मुझे ${s} की ${n} ${n === 1 ? 'बोरी' : 'बोरियाँ'} चाहिए, हर बोरी ${kg} किलो (कुल ${n * kg} किलो)। कृपया दाम बताइए।`,
  ask: { sell: s => `हमारे खेत में ${s} है। दाना कब लाएँ?`, buy: s => `मुझे ${s} ख़रीदना है। अभी कितना माल है?`, see: () => 'खेत देखना है। कौन सा दिन ठीक रहेगा?' }, copy2: 'यह संदेश कॉपी करें' } };
const STAGES = { sarson: [4, 5, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3], tisi: [2, 3, 5, 0, 0, 0, 0, 0, 0, 0, 1, 2], til: [0, 0, 0, 0, 0, 0, 1, 2, 3, 5, 0, 0] };
const WALL = { sarson: ['#ffd84a', '#f2bd12'], tisi: ['#a9b9ff', '#8c9ff8'], til: ['#ffb3cd', '#fb94b8'] };
const s = { seed: 'til', part: 'flower', month: 1, kg: 50, qty: 5, who: 'sell', tossed: 0, heap: 1, lift: 0, hide: 0, gust: 0, drop: 0, open: 0, still: isStill(), stages: STAGES, letters: L.en.letters };
let lang = 'en', page = 'home', W = 0, H = 0, P = 64, S = 0, u = 1, dpr = 1, R = { x: 0, y: 0, w: 0, h: 0 }, A = null, side = false, T = 0, D = 0, phase = 'in', pend = null, base = null, spec = null, hits = [], flood = null, wall = 'til', pat = {}, stamps = [], bits = [], sacks = [], bob = 0, bobV = 0, liftT = 0, tapHide = 0, dropT = -1, tops = [], bees = [], fishY = 0, fishV = 0, pads = [], hop = [0, 0], ripples = [];
const sec = () => $('#p-' + page), header = () => (side ? 40 : W >= 760 ? 60 : 46);
const M = { home: [72, 38, 41, 470], seeds: [26, 26, 39, 470], year: [28, 28, 42, 480], clean: [48, 48, 38, 410], order: [96, 32, 48, 410], ask: [35, 35, 34, 470] };

function layout() {
  base = null;   W = innerWidth; H = s.H = innerHeight; side = W > H && H < 520; root.classList.toggle('side', side);
  P = $('#pond').getBoundingClientRect().width; S = W - P;
  u = side ? .8 : clamp(min(S / 350, H / 720), .76, 1.65);
  dpr = min(qs.has('lite') ? 1 : slow ? 1.25 : 2, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); pat = {}; fresh(dpr); }
  const [l, r, b, mw] = M[page], e = sec(), w = side ? min(S * .56 - (l + r) * u, 380) : min(S - (l + r) * u, mw * max(1, u * (W >= 760 ? 1.05 : 1)));
  e.style.width = w + 'px'; const h = e.offsetHeight;
  const cx = side ? 6 + l * u + w / 2 : W < 760 ? l * u + (S - (l + r) * u) / 2 : max(S / 2, l * u + w / 2);
  const room = H - 18 * u - b * u - h - header(), need = { home: 320 * u, seeds: 330 * u, year: min(S / 2, 400 * u) + 14 * u, clean: 190 * u, order: 165 * u, ask: 265 * u }[page] + 10 * u, extra = side ? 0 : max(0, room - need), low = W >= 760 ? min(extra * .4, 70 * u) : min(extra * .5, 105 * u);
  s.low = low > 22 * u ? low : 0; s.free = extra - s.low; const gs = side ? 12 : 18 * u + s.low; R = { x: cx - w / 2, w, h, y: H - gs - b * u - h };
  if (side) R.y = max(16, R.y);
  
  A = side ? { x: R.x + w + r * u + 10, y: 40, w: S - (R.x + w + r * u) - 20, h: H - 40 - gs } : null;
  s.ground = H - gs; e.style.transform = `translate(${R.x}px,${R.y}px)`;
  pads = $$('#pond a i').map(i => { const q = i.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, r: q.width / 2 }; }); if (!fishY) fishY = pads[0].y;
  bubble();
}
// tone on tone leaves, flowers and fish: a wall like this is never left empty
function pattern(k) {
  if (pat[k]) return pat[k]; const c = document.createElement('canvas'), q = dpr; c.width = W * q; c.height = H * q; const x = c.getContext('2d'); x.scale(q, q); x.fillStyle = WALL[k][0]; x.fillRect(0, 0, W, H);
  x.strokeStyle = x.fillStyle = WALL[k][1]; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 2; const r = rnd(11), gap = 58 * max(1, u * .9);
  for (let j = 0, y = gap * .3; y < H + gap; y += gap * .86, j++) for (let X = (j % 2) * gap / 2 - 10; X < S + gap; X += gap) {
    x.save(); x.translate(X + (r() - .5) * 12, y + (r() - .5) * 12); const z = floor(r() * 5); x.rotate(z === 3 ? (r() - .5) * .8 : r() * TAU); const G = gap / 58; x.scale(G, G); x.beginPath();
    if (z < 2) { x.moveTo(-20, 8); x.quadraticCurveTo(0, -10, 20, -4); x.stroke(); for (let i = 0; i < 5; i++) { const t = i / 4, a = -20 + 40 * t, b = 8 - 26 * t + 14 * t * t; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(a + d * 2, b + d * 7, 7, 3, d * .9 - .3, 0, TAU); d > 0 ? x.fill() : x.stroke(); } } }
    else if (z === 2) { for (let i = 0; i < 5; i++) { x.rotate(TAU / 5); x.beginPath(); x.ellipse(0, -10, 5, 8, 0, 0, TAU); x.stroke(); } x.beginPath(); x.arc(0, 0, 3.4, 0, TAU); x.fill(); }
    else if (z === 3) { x.moveTo(16, 0); x.quadraticCurveTo(2, -13, -11, 0); x.quadraticCurveTo(2, 13, 16, 0); x.moveTo(-11, 0); x.lineTo(-20, -7); x.lineTo(-20, 7); x.closePath(); x.stroke(); x.beginPath(); x.arc(9, -1, 1.7, 0, TAU); x.fill(); for (const f of [-4, 0, 4]) { x.beginPath(); x.arc(f - 3, 0, 5, -1, 1); x.stroke(); } }
    else { for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.beginPath(); x.arc(0, -11, 2, 0, TAU); x.fill(); } x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.stroke(); }
    x.restore();
  }
  return pat[k] = c;
}
function ground() {
  const y = s.ground, h = H - y - s.low, F = y + h, n = Math.ceil(S / (18 * u)), st = S / n; if (s.low) K.soil(F, H + 4, S, u); shape([[-4, y], [S + 4, y], [S + 4, F + (s.low ? 0 : 4)], [-4, F + (s.low ? 0 : 4)]], { fill: C.leaf, w: 2.8 });
  for (let i = 0; i < n; i++) shape([[i * st, F], [(i + .5) * st, y + h * .2], [(i + 1) * st, F]], { fill: i % 2 ? C.red : C.sarson, w: 1.8, o: i / n * .3 });
}
let fl = null; function floorLayer() { const key = [S, H, s.ground, s.low, dpr].join(); if (fl?.key !== key) { const c = document.createElement('canvas'); c.key = key; c.width = Math.ceil((S + 6) * dpr); c.height = Math.ceil((H - s.ground + 16 * u) * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); x.translate(0, -(s.ground - 16 * u)); use(x); const d = getD(); setD(1); ground(); setD(d); use(g); fl = c; } g.drawImage(fl, 0, s.ground - 16 * u, fl.width / dpr, fl.height / dpr); }
function flanks() { // only where the wall is wide
  if (side) return; const l = page === 'order' ? R.x - 100 * u : R.x - 60 * u, rr = R.x + R.w + 50 * u, wide = page === 'year' ? 0 : 1, room = [l, S - rr], hh = min(H * .46, 380 * u); if (room[0] < 110 * u) return;
  const o = ['sarson', 'tisi', 'til'], n = min(4, floor((room[0] - 20) / (88 * u)));
  for (let i = 0; i < n; i++) for (const d of [0, 1]) { const k = wide ? (page === 'home' ? o[(i + d) % 3] : i % 2 ? s.seed : s.seed) : o[(i + d) % 3], x = d ? S - (50 + i * 88) * u : (50 + i * 88) * u, st = STAGES[k][s.month]; if (page === 'year') { if (!st) continue; stand(k, x, s.ground + 3, hh * [0, .22, .52, .82, .86, .6][st], sway(i + d), .1, 0); } else stand(k, x, s.ground + 3, hh * (.62 + ((i * 5 + d * 3) % 4) * .13), sway(i + d * 2), .15 + i * .05); }
}
const sway = i => s.still ? 0 : sin(T * .8 + i * 1.9) * .03 + s.gust * .08 * sin(T * 8 + i);
function bee(b) { at(b.x, b.y, 0, [b.d * u, u], () => { const f = sin(T * 40) * .4; for (const q of [-.5, .4]) at(-1, -5, q + f * .5, 1, () => shape(oval(0, -7, 4, 8, 14), { fill: '#ffffffcc', w: 1.4 })); shape(oval(0, 0, 10, 6.5, 18), { fill: C.sarson, w: 2 }); segs([[-3, -5.5, -3, 5.5], [2, -6, 2, 6]], 2.6); dot(9, -1, 4, INK); }); }
function pond() {
  const x0 = S; g.fillStyle = C.pond; g.fillRect(x0, 0, P, H);
  g.strokeStyle = '#5566e0'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); for (let j = 0, y = 12; y < H; y += 19, j++) for (let x = x0 + 14 + (j % 2) * 17; x < W - 4; x += 34) { const k = s.still ? 0 : sin(T * 1.2 + y * .04 + x * .1) * 3; g.moveTo(x - 8 + k, y); g.quadraticCurveTo(x + k, y - 6, x + 8 + k, y); } g.stroke();
  for (const r of ripples) { const t = (T - r.t) / 1.1; if (t < 0 || t > 1) continue; g.globalAlpha = 1 - t; for (const q of [.6, 1]) shape(oval(r.x, r.y, P * .55 * t * q + 4, P * .45 * t * q + 4, 26), { ink: '#fff', w: 2 }); g.globalAlpha = 1; }
  // two small fish of their own, then the one that shows the way
  if (!s.still) for (let i = 0; i < 2; i++) { const f = ((T * (.028 + i * .011) + i * .5) % 1) * (H + 80) - 40, y = i ? H - f : f; K.fish(x0 + P * (i ? .28 : .74) + sin(T + i) * 5, y, P / 150, i ? -PI / 2 : PI / 2, T + i, '#4757d6', '#5f6fe8'); }
  const gl = [g1 => { }, 0];
  pads.forEach((p, i) => { const on = IDS[i] === page, r = p.r * (on ? 1.02 : .92), w = s.still ? 0 : sin(T * .9 + i * 2) * 1.6;
    if (on) for (let k = 0; k < 9; k++) at(p.x, p.y + w, k / 9 * TAU + .2, 1, () => { g.translate(r * .62, 0); petal(r * .72, r * .24, k % 2 ? '#ff7fb0' : '#ffc0d8', .55, 0, 1.8); });
    at(p.x, p.y + w, .5 + i * .8, 1, () => { const q = []; for (let k = 0; k <= 26; k++) { const a = .2 + k / 26 * (TAU - .4); q.push([cos(a) * r, sin(a) * r]); } q.push([r * .2, 0]); shape(q, { fill: on ? C.sarson : C.leaf, w: 2 }); segs(Array.from({ length: 9 }, (_, k) => { const a = .55 + k * .65; return [cos(a) * r * .68, sin(a) * r * .68, cos(a) * r * .92, sin(a) * r * .92]; }), 1.3, INK); });
    dot(p.x, p.y + w, r * .62, C.rice, 0, 1.6); glyph(IDS[i], p.x, p.y + w, r * .5); });
  const go = pads[max(0, IDS.indexOf(page))]; if (go) { const x = go.x - go.r * .2, dy = fishV, ang = abs(dy) > 14 ? (dy > 0 ? PI / 2 : -PI / 2) : null; const orb = s.still ? 2.1 : T * .55, idle = ang === null; K.fish(idle ? go.x + cos(orb) * go.r * .92 : x - go.r * .72, idle ? go.y + sin(orb) * go.r * 1.2 : fishY, P / 92, idle ? (s.still ? 0 : orb + PI / 2) : ang, T * (idle ? 1 : 2)); }
  const e = Array.from({ length: 14 }, (_, i) => [x0 + sin(i * 1.3) * 2.4, -6 + i * (H + 12) / 13]); shape(cr(e, false, 6), { closed: false, dbl: 8, tick: 7 });
}
function glyph(k, x, y, r) { at(x, y, 0, r / 12, () => { const w = 1.8;
  if (k === 'home') { shape(cr([[-9, 4], [-7, -4], [0, -8], [7, -4], [9, 4]], false, 5), { fill: C.red, w }); segs([[-9, 4, 9, 4], [-5, 5, -5, 8], [5, 5, 5, 8], [-3, -6, -3, 3], [3, -6, 3, 3]], w); shape(oval(-11, 0, 3, 2.6, 10), { fill: C.leaf, w: 1.5 }); }
  if (k === 'seeds') { shape(cr([[-3, -4], [-9, 2], [-5, 9], [5, 9], [9, 2], [3, -4]], true, 5), { fill: C.red, w }); segs([[-5, -4, 5, -4], [0, -5, 0, -11], [-7, 3, 7, 3]], w); leaf(0, -7, -.6, 8, 2.4); leaf(0, -7, PI + .6, 8, 2.4); }
  if (k === 'year') { for (let i = 0; i < 5; i++) at(0, 7, PI + (i + .5) / 5 * PI, 1, () => petal(16, 3.4, i % 2 ? C.sarson : C.leaf, .7, 0, 1.4)); dot(0, 6, 3.4, C.tisi, 0, w); }
  if (k === 'clean') { shape(cr([[-9, -5], [-9, 3], [-6, 8], [6, 8], [9, 3], [9, -5]], false, 5), { fill: C.bamboo, w }); segs([[-9, -5, 9, -5], [-8, 0, 8, 0], [-7, 4, 7, 4]], w); for (const q of [-5, 0, 5]) dot(q, -9, 1.7, C.red, 0, 1); }
  if (k === 'order') { shape(cr([[-3, -7], [6, -7], [10, 0], [9, 9], [5, 9], [4, 4], [-1, 4], [-2, 9], [-6, 4], [-7, 1], [-11, 6], [-11, -1], [-8, -6]], true, 4), { fill: C.orange, w }); dot(-6, -2, 1.3, INK); shape(oval(-1, -2, 3, 4, 10), { fill: C.til, w: 1.4 }); }
  if (k === 'ask') { shape([[-7, -1], [7, -1], [7, 9], [-7, 9]], { fill: C.rice, w }); shape([[-11, 0], [0, -10], [11, 0]], { fill: C.bamboo, w }); shape([[-2, 9], [-2, 3], [2, 3], [2, 9]], { fill: C.red, w: 1.4 }); }
}); }
function drawSacks(b, avail, aw) {
  const w0 = min(b.w, aw), n = s.qty, big = s.kg === 50 ? 1 : .82; let cw = (A ? A.w / 5.4 : 46 * u) * big, per = max(1, floor(w0 / cw)), rows = Math.ceil(n / per); while (rows * cw * .78 > avail - 14 * u && cw > 14) { cw *= .93; per = max(1, floor(w0 / cw)); rows = Math.ceil(n / per); }
  for (let i = 0; i < n; i++) { const row = floor(i / per), col = i % per, cnt = min(per, n - row * per), x = b.x + (col - (cnt - 1) / 2) * cw, y = b.y + 3 - row * cw * .78, t = s.still ? 1 : clamp((T - (sacks[i] ?? 0)) / .45); if (t <= 0) continue; const f = 1 - t, by = t < 1 ? -f * f * avail : 0; at(x, y + by, (rnd(i + 3)() - .5) * .12, 1, () => K.sack(0, 0, cw * .98, cw * .94, s.seed, .2)); }
}
function particles(dt) {
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.vx += b.wind * dt; b.a += b.va * dt; b.life -= dt; }
  bits = bits.filter(b => b.life > 0 && b.y < H + 20 && (b.straw || b.vy < 0 || b.y < b.floor));
  for (const b of bits) { g.globalAlpha = min(1, b.life * 2); at(b.x, b.y, b.a, 1, () => b.straw ? (b.k > .6 ? line([[-b.r * 2.6, 0], [b.r * 2.6, b.r * .5]], b.r * .8 + 1.4, INK) || line([[-b.r * 2.6, 0], [b.r * 2.6, b.r * .5]], b.r * .7, '#f0cf7a') : shape(oval(0, 0, b.r * 1.7, b.r * .7, 10), { fill: '#f7dd96', w: 1.4 })) : s.seed === 'sarson' ? dot(0, 0, b.r, b.k > .3 ? C.brown : C.sarson, 0, 1.3) : shape(oval(0, 0, b.r * 1.35, b.r * .8, 10), { fill: s.seed === 'til' ? '#fff' : C.brown, w: 1.3 })); g.globalAlpha = 1; }
}
let last = 0, slow = false, acc = 0, cnt = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; if (s.still && !dirty && last) return; if (raw < .021) return; last = now; const dt = min(.05, raw); if (!s.still) T += dt; dirty = false;
  if (!document.hidden && !slow && raw < .5) { acc += raw; if (++cnt === 50) { if (acc / 50 > .034) { slow = true; layout(); } acc = cnt = 0; } }
  step(dt); paint(dt);
}
let dirty = true;
function step(dt) {
  if (s.still) { D = 1; if (pend) swap(); s.open = 1; fishV = 0; fishY = pads[max(0, IDS.indexOf(page))].y; s.lift = 1; return; }
  if (phase === 'out') { D -= dt / .24; if (D <= 0) { D = 0; swap(); } } else D = min(1, D + dt / 1.25);
  s.open += ((s.part === 'pod' && phase === 'in' && D > .8 ? 1 : 0) - s.open) * min(1, dt * 3);
  s.gust *= Math.exp(-dt * 1.4); bobV += (-bob * 190 - bobV * 13) * dt; bob += bobV * dt; s.lift += (liftT - s.lift) * min(1, dt * 4); if (liftT && T > s.liftEnd) liftT = 0;
  s.hide += ((T < tapHide ? 1 : 0) - s.hide) * min(1, dt * 6); s.heap += ([1, .92, .84, .78, .74][s.tossed] - s.heap) * min(1, dt * 3);
  if (dropT >= 0) { s.drop = (T - dropT) / 2.6; if (s.drop >= 1) { s.drop = 0; dropT = -1; } }
  hop = hop.map(h => max(0, h - dt * 2.2)); const to = pads[max(0, IDS.indexOf(page))].y, v = clamp((to - fishY) * 5, -900, 900); fishV += (v - fishV) * min(1, dt * 9); fishY += fishV * dt;
}
function paint(dt) {
  s.letters = L[lang].letters; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.drawImage(pattern(wall), 0, 0, W, H);
  if (flood) { const t = s.still ? 1 : (T - flood.t) / .75; g.save(); g.beginPath(); const r = ease(t) * Math.hypot(W, H) + 1; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = r * (1 + sin(a * 7 + flood.t) * .05 + sin(a * 3) * .06); g.lineTo(flood.x + cos(a) * q, flood.y + sin(a) * q); } g.clip(); g.drawImage(pattern(flood.k), 0, 0, W, H); g.restore(); if (t >= 1) { wall = flood.k; flood = null; } }
  setD(1); for (const m of stamps) { const t = s.still ? 1 : clamp((T - m.t) / .5), q = t < 1 ? 1 + sin(t * PI) * .3 : 1; if (t > 0) flower(m.k, m.x, m.y, m.r * ease(t) * q + .1, m.a + (1 - ease(t)) * 2); }
  setD(ease(D) * .6 + D * .4); g.globalAlpha = 1; const oy = bob; g.save(); floorLayer(); if (s.free > 90 * u && page !== 'home' && page !== 'seeds' && page !== 'ask' && !(page === 'order' && s.qty > 10)) K.sun(R.x + R.w / 2, header() + s.free * .5, min(s.free * .36, 62 * u), s.still ? 0 : T); flanks();
  const top = header(), aw = A ? A.w : (W >= 760 ? min(S - 40, 900 * u) : S), box = { ...R, y: R.y + (page === 'clean' ? oy : 0) }; let b;
  const art = (y) => A ? { x: A.x + A.w / 2, y: s.ground, w: min(A.w, R.w) } : y, av = y => A ? A.h - 6 : y - top - 6;
  if (page === 'home') { b = base && base.p === 'home' ? base.b : K.tortoise(box, u, T, s); const q = A ? { x: A.x + A.w / 2, y: s.ground, w: A.w * 1.04 } : b; K.grove(q, av(b.y), u, T, s); tops = [q, av(b.y)]; b = K.tortoise(box, u, T, s); }
  if (page === 'seeds') { const f = { x: R.x + R.w / 2, y: R.y - 50 * u, w: min(R.w * .54, 240 * u) }, q = art(f); if (D > .02) spec = K.specimen(q, av(q.y), A ? A.w : aw, u, T, s); if (!A) K.pot(box, u); else K.pot(box, u); }
  if (page === 'year') { const q = A ? { x: A.x + A.w / 2, y: s.ground, apart: 1 } : { x: R.x + R.w / 2, y: R.y - 6 * u }; hits = K.peacock(box, u, T, s, q, av(q.y), aw); }
  if (page === 'clean') { if (A) K.sun(A.x + A.w / 2, A.y + A.h * .5, min(A.w, A.h) * .3, s.still ? 0 : T); particles(dt); b = K.tray(box, u, T, s); }
  if (page === 'order') { b = K.elephant(box, u, T, s); const q = art(b); drawSacks(q, av(b.y), A ? A.w : b.w * .94); }
  if (page === 'ask') { b = K.house(box, u, T, s, A ? 0 : av(R.y)); if (b) { const k = min(1.05 * u, (b.y - top) / 130); K.parrot(b.l + 22 * u, b.y, k, -1, T, sin(hop[0] * PI)); K.parrot(b.r - 14 * u, b.y, k * .92, 1, T, sin(hop[1] * PI)); } else { const y = s.ground - 58; line([[A.x + 10, y + 5], [A.x + A.w * .5, y], [A.x + A.w - 6, y + 3]], 9, INK); line([[A.x + 10, y + 5], [A.x + A.w * .5, y], [A.x + A.w - 6, y + 3]], 4, C.orange); K.parrot(A.x + A.w * .3, y, 1.25, 1, T, sin(hop[0] * PI)); K.parrot(A.x + A.w * .72, y, 1.15, 1, T, sin(hop[1] * PI)); } }
  if (b) base = { p: page, b }; g.restore();
  if (page === 'home' && !s.still && D > .5) { const [q, a] = tops, H2 = min(a - 26 * u, 330 * u), spot = { sarson: [[.04, .98], [.6, .78], [-.6, .76]], tisi: [[.36, .74], [-.8, .56], [-.1, .5]], til: [[-.3, .66], [.84, .5], [-.3, .5]] }[s.seed]; spot.forEach(([X, h], i) => { const e = bees[i] || (bees[i] = { x: S * i, y: 40, d: 1 }), tx = q.x + X * q.w * .5 + sin(T * 1.7 + i * 2) * 20 * u, ty = q.y - H2 * h - 14 * u + cos(T * 2.3 + i) * 11 * u, nx = e.x + (tx - e.x) * min(1, dt * 2.6); if (abs(nx - e.x) > .15) e.d = nx > e.x ? 1 : -1; e.x = nx; e.y += (ty - e.y) * min(1, dt * 2.6); g.globalAlpha = clamp(D * 2 - 1); bee(e); g.globalAlpha = 1; }); }
  setD(1); pond();
  if (page === 'clean') sec().style.transform = `translate(${R.x}px,${R.y + oy}px)`;
}

// ---- words and choices
function swap() { const p = pend; pend = null; phase = 'in'; $$('main section').forEach(e => { e.hidden = e.id !== 'p-' + p; e.classList.remove('on'); }); page = p; base = null; stamps = []; bits = []; layout(); if (p === 'order') load(0, .5); if (p === 'ask') setTimeout(() => $('#bubble').classList.add('on'), 500); const e = sec(); e.offsetWidth; e.classList.add('on'); if (focusNext) { e.querySelector('h1,h2').focus({ preventScroll: true }); focusNext = false; } }
let focusNext = false;
function go(p, focus) { if (!IDS.includes(p)) p = 'home'; if (p === (pend || page) && phase === 'in' && sec().classList.contains('on')) return; focusNext = focus; pend = p; $$('#pond a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); sec().classList.remove('on'); $('#bubble').classList.remove('on'); phase = 'out'; const q = pads[IDS.indexOf(p)]; if (q) ripples = [{ x: q.x, y: q.y, t: T }, { x: q.x, y: q.y, t: T + .22 }]; dirty = true; }
function load(from, delay = 0) { for (let i = from; i < s.qty; i++) sacks[i] = T + delay + (i - from) * .07; s.liftEnd = T + 2.2 + delay; liftT = 1; }
const mine = k => L[lang].name[k];
function words() {
  const l = L[lang]; root.lang = lang; root.dataset.l = lang; $$('[data-e]').forEach(e => e.setAttribute('aria-label', e.dataset[lang === 'en' ? 'e' : 'h'])); $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  $$('[data-pick]').forEach(b => { const [k, v] = b.dataset.pick.split('='); b.setAttribute('aria-pressed', String(s[k]) === v); });
  const put = (q, t, html) => { const e = $(q); if (e.dataset.t !== t) { e.dataset.t = t; html ? e.innerHTML = t : e.textContent = t; } };
  put('#seed-t', l.info[s.seed + '-' + s.part]); put('#month-o', l.months[s.month]); $('#month').value = s.month; $('#month').setAttribute('aria-valuetext', l.months[s.month]); for (const k in STAGES) put('#st-' + k, l.stage[STAGES[k][s.month]]);
  put('#beat-t', l.beat[s.seed]); put('#toss', l.toss[s.tossed]); put('#toss-t', l.tossed[s.tossed]); put('#q-t', l.sacks(s.qty, s.kg), true); $('#q-less').disabled = s.qty <= 1; $('#q-more').disabled = s.qty >= 24; put('#copy', l.copy); put('#copy-t', l.nosend); put('#copy2', l.copy2); put('#bubble', l.ask[s.who](mine(s.seed)));
  layout(); dirty = true;
}
function bubble() { const e = $('#bubble'); e.hidden = page !== 'ask'; if (e.hidden) return; const top = header(); if (A) { Object.assign(e.style, { width: A.w * .94 + 'px', left: A.x + A.w * .03 + 'px', top: top + 14 + 'px' }); return; } const w = min(S - 24, 400 * max(1, u * .9)); e.style.width = w + 'px'; const h = e.offsetHeight, rh = min(76 * u, (R.y - top - 6) * .4), y = R.y - 21 * u - rh, k = min(1.05 * u, (y - top) / 130); e.style.left = R.x + R.w / 2 - w / 2 + 'px'; e.style.top = max(top + 2, y - 74 * k - h - 12) + 'px'; }
let tapAt = null;
function pick(k, v, x, y) {
  if (k === 'kg') v = +v; if (s[k] === v) return; s[k] = v;
  if (k === 'seed') { flood = { k: v, x: x ?? R.x + R.w / 2, y: y ?? R.y, t: T }; s.gust = 1; s.drop = 0; dropT = -1; s.open = 0; s.tossed = 0; bits = []; if (page === 'order') load(0); }
  if (k === 'part') { s.open = 0; s.drop = 0; dropT = -1; if (!s.still) D = .3; } if (k === 'kg') load(0); if (k === 'who') hop = [1, .8]; words();
}
function toss() { if (s.tossed === 4) { s.tossed = 0; words(); return; } s.tossed++; bobV = -330; const w = R.w, y = R.y - 16 * u, big = [0, 1, .75, .45, .2][s.tossed]; if (!s.still) { for (let i = 0; i < 46; i++) bits.push({ x: R.x + w * (.12 + .76 * random()), y, vx: (random() - .5) * 60, vy: -(260 + random() * 260) * min(1.2, u), g: 760, wind: 0, a: 0, va: random() * 6, r: (2.6 + random() * 1.4) * u, k: random(), life: 3, floor: y + 6 }); for (let i = 0; i < 40 * big + 6; i++) bits.push({ straw: 1, x: R.x + w * (.12 + .76 * random()), y, vx: (random() - .5) * 80, vy: -(300 + random() * 260) * min(1.2, u), g: 330, wind: (A ? 1 : -1) * (190 + random() * 260), a: random() * 6, va: (random() - .5) * 12, r: (2.4 + random() * 2.6) * u * (.6 + big * .5), k: random() * (s.tossed === 1 ? 1.5 : s.tossed === 2 ? .9 : .6), life: 2.6 }); } words(); }
async function copy(t, btn, back) { const l = L[lang]; let ok = true; try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } $(btn).textContent = ok ? l.copied : l.failed; $(btn).dataset.t = ''; setTimeout(words, 2600); }
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; if (b.dataset.pick) { const [k, v] = b.dataset.pick.split('='); pick(k, v, e.clientX || undefined, e.clientY || undefined); }
  if (b.dataset.lang) { lang = b.dataset.lang; words(); } if (b.id === 'm-less' || b.id === 'm-more') { s.month = (s.month + (b.id === 'm-more' ? 1 : 11)) % 12; words(); }
  if (b.id === 'toss') toss(); if (b.id === 'q-more' && s.qty < 24) { s.qty++; load(s.qty - 1); words(); } if (b.id === 'q-less' && s.qty > 1) { s.qty--; words(); }
  if (b.id === 'copy') copy(L[lang].order(s.qty, s.kg, mine(s.seed)), '#copy'); if (b.id === 'copy2') { copy(L[lang].ask[s.who](mine(s.seed)), '#copy2'); hop = [1, .8]; }
  const h = b.getAttribute('href'); if (h && h[0] === '#') { e.preventDefault(); if (location.hash !== h) try { history.pushState(null, '', h); } catch { } go(h.slice(1), e.detail === 0); }
});
$('#month').addEventListener('input', e => { s.month = +e.target.value; words(); });
addEventListener('popstate', () => go(location.hash.slice(1) || 'home')); addEventListener('hashchange', () => go(location.hash.slice(1) || 'home'));
// a tap on the wall paints a flower; a tap on a creature gets an answer
let down = null; cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch { } });
cv.addEventListener('pointercancel', () => { down = null; });
cv.addEventListener('pointerup', e => {
  if (!down) return; const x = e.clientX, y = e.clientY, dy = y - down[1], dx = x - down[0]; down = null; if (x > S) return; const i = IDS.indexOf(pend || page);
  if (abs(dy) > 60 && abs(dy) > abs(dx) * 1.4) { const n = clamp(i + (dy < 0 ? 1 : -1), 0, 5); if (n !== i) { try { history.pushState(null, '', '#' + IDS[n]); } catch { } go(IDS[n]); } return; }
  if (page === 'year') { const m = hits.findIndex(h => h && Math.hypot(h.x - x, h.y - y) < max(h.r, 15)); if (m >= 0) { s.month = m; return words(); } }
  if (page === 'seeds' && spec && Math.hypot(spec.x - x, spec.y - y) < spec.r) { if (s.part === 'flower' && s.seed === 'tisi' && dropT < 0 && !s.still) dropT = T; else { s.open = 0; s.gust = 1; } return; }
  if (page === 'clean' && y > R.y - 50 * u && y < R.y) return toss();
  if (page === 'home' && y > R.y - 34 * u) { tapHide = T + 1.3; return; }
  if (page === 'order' && x < R.x && y > R.y - 30 * u) { liftT = 1; s.liftEnd = T + 1.8; return; }
  if (page === 'ask' && y > R.y - 170 * u && y < R.y) { hop = [1, .8]; return; }
  stamps.push({ x, y, r: (15 + random() * 9) * u, a: random() * 6, k: s.seed, t: T }); if (stamps.length > 40) stamps.shift(); dirty = true;
});
let wheelT = 0; addEventListener('wheel', e => { if (e.ctrlKey || abs(e.deltaY) < 24 || performance.now() - wheelT < 900) return; const i = IDS.indexOf(pend || page), n = clamp(i + (e.deltaY > 0 ? 1 : -1), 0, 5); if (n === i) return; wheelT = performance.now(); try { history.replaceState(null, '', '#' + IDS[n]); } catch { } go(IDS[n]); }, { passive: true });
addEventListener('keydown', e => { if (!/^(PageDown|PageUp)$/.test(e.key)) return; const n = clamp(IDS.indexOf(pend || page) + (e.key === 'PageDown' ? 1 : -1), 0, 5); try { history.pushState(null, '', '#' + IDS[n]); } catch { } go(IDS[n], true); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { pat = {}; layout(); dirty = true; }, 80); }); calm.addEventListener('change', () => { s.still = isStill(); dirty = true; });
if (qs.get('l') === 'hi' || (!qs.has('l') && /^hi/i.test(navigator.language || ''))) lang = 'hi'; if (WALL[qs.get('seed')]) s.seed = wall = qs.get('seed');
const first = location.hash.slice(1); page = IDS.includes(first) ? first : 'home'; pend = page; $$('main section').forEach(e => { e.hidden = e.id !== 'p-' + page; }); words(); pend = null; $$('#pond a').forEach(a => a.getAttribute('href') === '#' + page && a.setAttribute('aria-current', 'page')); fishY = pads[IDS.indexOf(page)].y; sec().classList.add('on'); if (page === 'order') load(0, .6); if (page === 'ask') $('#bubble').classList.add('on');
document.fonts.ready.then(() => { layout(); dirty = true; }); document.fonts.addEventListener?.('loadingdone', () => { layout(); dirty = true; });
requestAnimationFrame(frame);
window.__b = { s, go, paint, get R() { return R; }, get u() { return u; } };
