// Dehleez. One number, P (0 to 1, how far the walk has been scrolled), drives the film, the panels and the menu.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lin = (v, a, b) => clamp((v - a) / (b - a));
const ease = x => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, saver = !!navigator.connection?.saveData || /[?&]stills/.test(location.search);

// ---------- the walk: where each stop sits in the scroll (from, to) and in the film ----------
const STOPS = [{ a: 0, b: .045, f: 0 }, { a: .24, b: .37, f: 74 / 189 }, { a: .46, b: .59, f: 108 / 189 }, { a: .68, b: .81, f: 142 / 189 }, { a: .93, b: 1, f: 1 }];
const SLIDE = [.45, .42, .5, .6, .4];      // how much of the panel's height the picture moves up at each stop
const PINS = { wide: [[.3273, .5548], [.4949, .5672], [.8066, .5904]], tall: [[.1923, .4001], [.4447, .4028], [.86, .4073]] };
const filmAt = p => { for (let i = 0; i < 4; i++) { const s = STOPS[i], n = STOPS[i + 1]; if (p <= s.b) return s.f; if (p < n.a) return s.f + (n.f - s.f) * lin(p, s.b, n.a); } return 1; };
const up = (i, p) => { const s = STOPS[i], r = .022; return Math.min(i ? ease(lin(p, s.a - r * .4, s.a + r)) : 1, i < 4 ? 1 - ease(lin(p, s.b - r, s.b + r * .4)) : 1); };

// ---------- stills: sharp pictures of each stop, also the whole site where the film can't run ----------
const shape = () => innerWidth / innerHeight < .9 ? 'tall' : 'wide';
let kind = shape(), dirty = true;
const pics = {};
function pic(name) {
  const k = kind + '-' + name; let p = pics[k];
  if (!p) { p = pics[k] = new Image(); p.onload = () => dirty = true; p.src = `assets/img/${k}.webp`; }
  return p.complete && p.naturalWidth ? p : null;
}

// ---------- the film, decoded once in a worker ----------
let film, last = null;
function loadFilm() {
  film?.worker?.terminate(); film?.bmp.forEach(e => e.b?.close()); last = null;
  const f = film = { n: 0, blobs: [], bmp: new Map(), ready: false };
  if (calm || saver || !('VideoDecoder' in window) || !('OffscreenCanvas' in window)) return;
  f.worker = new Worker('assets/js/film-worker.js?v=1');
  f.worker.onmessage = ({ data: m }) => {
    if (m.n) f.n = m.n;
    if (m.blob) { f.blobs[m.i] = m.blob; dirty = true; }
    if (m.done) { f.ready = true; dirty = true; f.worker.terminate(); }
    if (m.err) { console.warn('film', m.err); f.n = 0; f.blobs = []; dirty = true; }
  };
  f.worker.postMessage({ url: new URL(`assets/film/walk-${kind}.mp4`, location.href).href });
}
function bitmap(i) {
  if (!film.blobs[i]) return null;
  let e = film.bmp.get(i);
  if (e) { film.bmp.delete(i); film.bmp.set(i, e); return e.b; }
  e = { b: null }; film.bmp.set(i, e);
  createImageBitmap(film.blobs[i]).then(b => { e.b = b; dirty = true; });
  if (film.bmp.size > 28) { const k = film.bmp.keys().next().value, o = film.bmp.get(k); film.bmp.delete(k); if (o.b && o.b !== last) o.b.close(); }
  return null;
}

// ---------- drawing ----------
const cv = $('#film'), g = cv.getContext('2d', { alpha: false }), stage = $('#stage'), pin = $('#pin'), dados = $$('.dado');
let W = 0, H = 0, dh = [], box = { x: 0, y: 0, w: 1, h: 1 };
function size() {
  const d = Math.min(devicePixelRatio || 1, 2); W = stage.clientWidth; H = stage.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  dh = dados.map(e => e.offsetHeight); dirty = true;
  const run = $('#track').offsetHeight - innerHeight;
  $$('#track i').forEach((e, i) => e.style.top = run * mid(i) + 'px');
  if (shape() !== kind) { kind = shape(); last = null; loadFilm(); }
}
const mid = i => i === 0 ? 0 : i === 4 ? 1 : (STOPS[i].a + STOPS[i].b) / 2;
function draw(img, a = 1) { if (!img || a <= 0) return; g.globalAlpha = a; const s = cv.width / W; g.drawImage(img, box.x * s, box.y * s, box.w * s, box.h * s); }
const state = { fee: 0, time: 0, lift: 0 }, mix = { noon: 0, night: 0 };
function render(p) {
  const wide = kind === 'wide', ar = wide ? 16 / 9 : 9 / 16, open = dados.map((e, i) => up(i, p));
  let lift = 0, shift = 0; open.forEach((o, i) => { lift += o * dh[i]; shift += o * dh[i] * SLIDE[i]; });
  const w = Math.max(W, H * ar), h = w / ar;
  // when a panel is up, the picture slides up with it, so the subject stays in the part you can see
  box = { w, h, x: (W - w) / 2, y: wide ? (H - h) / 2 - Math.min(shift, H * .3) : Math.min(0, (H - h) * .3) };
  if (wide) { const under = H - lift; if (box.y + h < under) box.y = under - h; } 
  const F = filmAt(p);
  // film
  let drawn = false;
  if (film.n) {
    const x = F * (film.n - 1), i = Math.floor(x), t = x - i;
    for (const k of [0, 1, 2, -1, 3, -2, 4, 5]) bitmap(i + k);
    const a = film.bmp.get(i)?.b, b = film.bmp.get(i + 1)?.b;
    if (a) { draw(a); if (b && t > .02) draw(b, t); if (last && last !== a && ![...film.bmp.values()].some(e => e.b === last)) last.close(); last = a; drawn = true; } else if (last && film.blobs[i]) { draw(last); drawn = true; }
  }
  if (!drawn) {     // stills only: fade from stop to stop
    const j = Math.max(0, STOPS.findLastIndex(s => p >= s.a - .02)), n = Math.min(4, j + 1);
    const a = pic('s' + j), k = j === n ? 0 : ease(lin(p, STOPS[j].b + .03, STOPS[n].a - .03));
    if (a) draw(a); else if (!last) { g.fillStyle = '#c9a253'; g.fillRect(0, 0, cv.width, cv.height); }
    draw(pic('s' + n), k);
  }
  // sharp still while you stand at a stop, and the hall in another light
  open.forEach((o, i) => { if (o > .01) { draw(pic('s' + i), lin(o, .55, 1)); if (i === 2) for (const l of ['noon', 'night']) if (mix[l] > .004) draw(pic(l), mix[l] * lin(o, .3, .9)); } });
  g.globalAlpha = 1;
  // panels
  dados.forEach((e, i) => { const o = open[i]; e.style.visibility = o > .001 ? 'visible' : 'hidden'; e.style.transform = `translateY(${((1 - o) * 102).toFixed(2)}%)`; e.inert = o < .6; });
  const [px, py] = PINS[kind][state.lift]; pinX += (px - pinX) * (calm ? 1 : .2); 
  const tx = box.x + pinX * box.w, half = pin.firstChild.offsetWidth / 2 + 10, off = clamp(tx, half, W - half) - tx;
  pin.style.transform = `translate(${tx}px,${box.y + py * box.h}px)`; pin.firstChild.style.marginLeft = off + 'px'; pin.firstChild.style.setProperty('--tip', -off + 'px'); pin.style.opacity = lin(open[3], .7, 1);
  const here = STOPS.findLastIndex((s, i) => p >= (i ? (STOPS[i - 1].b + s.a) / 2 : 0));
  if (here !== now) { now = here; $$('.top nav a').forEach((a, i) => i === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
}
let now = -1, pinX = PINS[kind][0][0];

// ---------- scroll ----------
let P = 0, prev = 0, glide = null;
const target = () => clamp(scrollY / ($('#track').offsetHeight - innerHeight));
function walkTo(i) {
  const run = $('#track').offsetHeight - innerHeight, to = run * mid(i), from = scrollY;
  if (calm) return scrollTo(0, to);
  glide = { from, to, t0: performance.now(), ms: clamp(Math.abs(to - from) / innerHeight * 1300, 900, 6000) };
}
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, () => glide = null, { passive: true }));
$$('[data-go]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); walkTo(+b.dataset.go); }));
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t;
  if (glide) { const k = clamp((t - glide.t0) / glide.ms); scrollTo(0, glide.from + (glide.to - glide.from) * ease(k)); if (k === 1) glide = null; }
  const T = target(); let np = calm ? T : P + (T - P) * (1 - Math.exp(-dt * 9)); if (Math.abs(T - np) < 1e-5) np = T;
  let moving = np !== P; P = np;
  for (const [i, l] of [[1, 'noon'], [2, 'night']]) { const g = state.time === i ? 1 : 0; if (mix[l] !== g) { mix[l] = calm ? g : clamp(mix[l] + Math.sign(g - mix[l]) * dt * 2.2); moving = true; } }
  if (Math.abs(pinX - PINS[kind][state.lift][0]) > .0005) moving = true;
  if (moving || dirty) { dirty = false; render(P); }
  $('.top').classList.toggle('off', scrollY > $('#track').offsetHeight - 80);
}

// ---------- choices ----------
const FEE = [['₹1,200', 'a month. Stop whenever you like.', 'by the month'], ['₹3,000', 'for 3 months, which is ₹1,000 a month.', 'for 3 months'], ['₹9,600', 'for a year, which is ₹800 a month.', 'for the year']];
const TIME = [['The quiet batch', 'Low sun through the jaali, and most racks are free.', '6 am'], ["The women's hour", '11 to 1 every day, with a woman coach on the floor.', '12 noon'], ['The full house', 'Everyone is here after work. You share racks and count for each other.', '8 pm']];
const LIFT = [['Start with 5 kg', 'Day one is five basic movements with this pair and a coach beside you.', "I'm new to this", '5 kg'], ['Start with 10 kg', 'Show the coach your squat and press first, then you get a plan.', 'I have trained for some months', '10 kg'], ['Start with 17.5 kg', 'Warm up here, then the racks across the hall are yours.', 'I have trained for some years', '17.5 kg']];
function show() {
  $('#feeBig').textContent = FEE[state.fee][0]; $('#feeTxt').textContent = FEE[state.fee][1];
  $('#timeBig').textContent = TIME[state.time][0]; $('#timeTxt').textContent = TIME[state.time][1];
  $('#liftBig').textContent = LIFT[state.lift][0]; $('#liftTxt').textContent = LIFT[state.lift][1]; $('#pin b').textContent = LIFT[state.lift][3];
  $('#msg').textContent = `Hello Dehleez, I would like to come for the free week, at ${TIME[state.time][2]}. ${LIFT[state.lift][2]}. If I stay, I will pay ${FEE[state.fee][2]}.`;
  dirty = true;
}
for (const id of ['fee', 'time', 'lift']) $$(`#${id} button`).forEach(b => b.addEventListener('click', () => {
  state[id] = +b.dataset.v; $$(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', x === b)); show();
}));
$('#copy').addEventListener('click', async () => {
  let ok = false; try { await navigator.clipboard.writeText($('#msg').textContent); ok = true; } catch {}
  $('#copied').textContent = ok ? 'Copied. On a real site this button would open the gym’s WhatsApp.' : 'Your browser would not copy it. Press and hold the message to select it.';
});

show(); size(); loadFilm(); addEventListener('resize', size); document.fonts?.ready.then(size);
['noon', 'night', 's1', 's2', 's3', 's4'].forEach((n, i) => setTimeout(() => pic(n), 1500 + i * 250));
requestAnimationFrame(frame);
