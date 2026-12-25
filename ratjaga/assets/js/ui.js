/* Ratjaga (sample): the press and its crunch, the kadhai, the stack, the clock
   and the bag. Sounds are made here with Web Audio, only after a press.
   Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const soft = matchMedia('(prefers-reduced-motion: reduce)');

  const menuBtn = $('.menu-btn'), links = $('#links');
  const shut = () => { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', () => { const o = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach((a) => a.addEventListener('click', shut));

  /* ---------- the time in Delhi ---------- */
  const delhi = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), g = (t) => +p.find((x) => x.type === t).value; return g('hour') * 60 + g('minute'); };
  const say = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const tick = () => { $('#h-time').textContent = `It is ${say(delhi())}`; };
  tick(); setInterval(tick, 15000);

  /* ---------- sound ---------- */
  let ac, noise, muted = false, fryS = null;
  function audio() {
    if (muted) return null; const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    try { ac ||= new A(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return null; }
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return ac;
  }
  // A phone lets sound start only when the finger lifts. The first crunch waits for that.
  ['pointerup', 'touchend'].forEach((k) => document.addEventListener(k, () => { if (ac && ac.state === 'suspended' && !muted) ac.resume(); }));
  // A crunch is a run of tiny snaps, thick at the start, with a thud under them.
  function crunch(k = 1) {
    const a = audio(); if (!a) return; const t0 = a.currentTime + 0.005, out = a.createGain(); out.gain.value = 0.9; out.connect(a.destination);
    const n = Math.round(16 + 16 * k); for (let i = 0; i < n; i++) {
      const at = t0 + Math.pow(Math.random(), 1.7) * 0.34, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), len = 0.006 + Math.random() * 0.022;
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 5200; f.Q.value = 0.8 + Math.random() * 2.4; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5 * (0.35 + Math.random() * 0.65), at + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 1.8, len + 0.02);
    }
    const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(170, t0); o.frequency.exponentialRampToValueAtTime(65, t0 + 0.11); g.gain.setValueAtTime(0.28, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.15);
  }
  function sizzle(on) {
    if (fryS) { const f = fryS; fryS = null; clearInterval(f.i); f.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08); setTimeout(() => { try { f.s.stop(); } catch (e) {} }, 600); }
    if (!on) return; const a = audio(); if (!a) return; const s = a.createBufferSource(), h = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise; s.loop = true; h.type = 'highpass'; h.frequency.value = 3200; g.gain.value = 0.0001; s.connect(h).connect(g).connect(a.destination); s.start();
    fryS = { s, g, wet: 1, i: setInterval(() => { const w = fryS ? fryS.wet : 0, t = a.currentTime; g.gain.setTargetAtTime(0.02 + 0.15 * w * (0.7 + Math.random() * 0.5), t, 0.03); if (Math.random() < 0.2 + 0.6 * w) { const p = a.createBufferSource(), f = a.createBiquadFilter(), q = a.createGain(); p.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 3500; f.Q.value = 3; q.gain.setValueAtTime(0.25 * (0.3 + w), t); q.gain.exponentialRampToValueAtTime(0.0001, t + 0.018); p.connect(f).connect(q).connect(a.destination); p.start(t, Math.random() * 1.9, 0.03); } }, 55) };
  }
  $('#mute').addEventListener('click', (e) => { muted = !muted; e.currentTarget.textContent = muted ? 'Sound off' : 'Sound on'; e.currentTarget.setAttribute('aria-pressed', String(muted)); if (muted) sizzle(false); });

  /* ---------- press a burger ---------- */
  function pressable(view, btn, done) {
    let down = false; const set = (d) => { if (d === down) return; down = d; view.dataset.press = d ? '1' : '0'; if (d) { view.dataset.crunch = +view.dataset.crunch + 1; done(); } changed(); };
    [view, btn].forEach((n) => { n.addEventListener('pointerdown', (e) => { if (e.button === 0) set(true); }); ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach((k) => n.addEventListener(k, () => set(false))); });
    btn.addEventListener('contextmenu', (e) => e.preventDefault()); view.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) set(true); }); btn.addEventListener('keyup', () => set(false)); btn.addEventListener('blur', () => set(false));
  }
  const KRR = ['कर्र!', 'कुर्र!', 'कड़क!', 'कर्र कर्र!'], AFTER = ['That was the crust.', 'Again. You know you want to.', 'The neighbours heard that one.', 'Now imagine it warm.', 'It springs back. That is the bun.', 'You could also just order it.']; let kn = 0;
  const box = $('#krr'), SPOT = [[22, 24, -14], [80, 20, 12], [16, 50, -8], [86, 48, 9]];
  pressable($('#hb'), $('#hb-press'), () => {
    crunch(1); const b = el('b', '', KRR[kn % KRR.length]), s = SPOT[kn % SPOT.length]; b.lang = 'hi'; b.style.cssText = `left:${s[0]}%;top:${s[1]}%;--r:${s[2]}deg`; box.append(b); setTimeout(() => b.remove(), 1200); $('#hb-say').textContent = AFTER[kn % AFTER.length]; kn++;
  });

  /* ---------- the kadhai ---------- */
  const fr = $('#fr'), go = $('#f-go'), use = $('#f-use'), fsay = $('#f-say'); let cook = 0, state = 'idle', t0 = 0, raf = 0, said = '';
  const tell = (s) => { if (s !== said) { said = s; fsay.textContent = s; } };
  const show = () => { const s = Math.round(cook * 360 / 5) * 5; $('#f-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; fr.dataset.cook = cook.toFixed(3); fr.dataset.state = state; };
  function step(now) {
    if (state !== 'in') return; const dt = Math.min(0.1, (now - t0) / 1000); t0 = now; cook = Math.min(2, cook + dt / 8); if (fryS) fryS.wet = clamp(1.2 - cook * 0.95, 0.08, 1);
    tell(cook < 0.35 ? 'Loud. That is water leaving the batter.' : cook < 0.72 ? 'The edges are turning. Not yet.' : cook < 0.86 ? 'It is getting quieter.' : cook < 1.2 ? 'Quiet now. Take it out!' : cook < 1.6 ? 'It is going dark.' : 'Smoke. That is smoke.'); show(); changed(); if (cook >= 2) { out(); return; } raf = requestAnimationFrame(step);
  }
  const GRADE = [[0.55, 'Pale', 'Too early. It is still flour on the outside and raw in the middle. Drop another.'], [0.84, 'Nearly', 'Golden at the edges, soft on top. Another thirty seconds would have done it.'], [1.22, 'Just right', 'That is the one. Crisp all over and juicy inside. You can work here.'], [1.58, 'Dark', 'A little far. Some people ask for it like this, and we do not argue.'], [9, 'Coal', 'That is coal. It happens to everyone once.']];
  function out() { state = 'out'; cancelAnimationFrame(raf); sizzle(false); const g = GRADE.find((x) => cook < x[0]); if (g[1] === 'Just right') setTimeout(() => crunch(0.7), 420); $('#f-word').textContent = g[1]; tell(g[2]); go.textContent = 'Fry another'; go.classList.remove('hot'); use.hidden = !(cook >= 0.55 && cook < 1.58); show(); changed(); }
  go.addEventListener('click', () => {
    if (state === 'in') { out(); return; }
    cook = 0; state = 'in'; use.hidden = true; go.textContent = 'Take it out'; go.classList.add('hot'); $('#f-word').textContent = 'in the oil'; show(); changed(); sizzle(true); t0 = performance.now(); raf = requestAnimationFrame(step);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sizzle(false); else if (state === 'in') { t0 = performance.now(); sizzle(true); } });

  /* ---------- the stack ---------- */
  // kind: [name, price, vegetarian, cm, chip colour, chip text]
  const PART = {
    crisp: ['Crisp chicken', 90, 0, 2.3, '#b0570c', '#fff'], paneer: ['Crisp paneer', 80, 1, 1.9, '#e58c1f', '#2a1503'], aloo: ['Aloo tikki', 40, 1, 1.9, '#e58c1f', '#2a1503'], mutton: ['Smashed mutton', 95, 0, 1.1, '#5b2612', '#fff'], noodle: ['Noodle patty', 50, 1, 1.8, '#f0bd52', '#2a1503'],
    cheese: ['Cheese', 20, 1, 0.3, '#ffad14', '#2a1503'], egg: ['Fried egg', 25, 0, 0.7, '#fffaf0', '#2a1503'], lettuce: ['Lettuce', 10, 1, 0.5, '#3a7a13', '#fff'], tomato: ['Tomato', 10, 1, 0.55, '#d6301a', '#fff'], onion: ['Onion', 10, 1, 0.55, '#a5246f', '#fff'], pickle: ['Pickle', 10, 1, 0.3, '#5d7a1c', '#fff'], mirchi: ['Green chilli', 5, 1, 0.3, '#2f6d0e', '#fff'], slaw: ['Slaw', 15, 1, 0.7, '#f2f0d2', '#2a1503'],
    'sauce:mayo': ['Garlic mayo', 10, 1, 0.2, '#fff3d4', '#2a1503'], 'sauce:smoky': ['Smoky sauce', 10, 1, 0.2, '#e8742a', '#2a1503'], 'sauce:chilli': ['Red chilli sauce', 10, 1, 0.2, '#d92a08', '#fff'], 'sauce:chutney': ['Green chutney', 10, 1, 0.2, '#41720c', '#fff'],
  };
  const GROUP = [['Patty', ['crisp', 'paneer', 'aloo', 'mutton', 'noodle']], ['On top', ['cheese', 'egg']], ['Fresh', ['lettuce', 'tomato', 'onion', 'pickle', 'mirchi', 'slaw']], ['Sauce', ['sauce:mayo', 'sauce:smoky', 'sauce:chilli', 'sauce:chutney']]];
  const HOUSE = { // from the bottom up
    crisp: ['The Ratjaga', 'Crisp chicken, cheese, pickle, smoky sauce', ['sauce:mayo', 'lettuce', 'crisp', 'cheese', 'pickle', 'sauce:smoky']],
    aloo: ['Tikki After School', 'Aloo tikki, green chutney, tomato, onion', ['sauce:chutney', 'aloo', 'tomato', 'onion']],
    paneer: ['Paneer Loud', 'Crisp paneer, green chutney, lettuce, onion', ['sauce:chutney', 'lettuce', 'paneer', 'onion', 'sauce:smoky']],
    noodle: ['Hostel Noodle', 'A crisp noodle patty, cheese, green chilli', ['sauce:chilli', 'noodle', 'cheese', 'mirchi']],
    egg: ['Sunrise Egg', 'Fried egg, cheese, garlic mayo', ['sauce:mayo', 'cheese', 'egg']],
    smash: ['Two Smashed', 'Two thin mutton patties, cheese on both', ['mutton', 'cheese', 'mutton', 'cheese', 'onion', 'sauce:smoky']],
    tower: ['The Night Shift', 'Two crisp chicken, two cheese, slaw', ['sauce:mayo', 'lettuce', 'crisp', 'cheese', 'crisp', 'cheese', 'slaw']],
  };
  const BUN = 30, MAXL = 12, veg = (l) => l.every((k) => PART[k][2]), cost = (l) => l.reduce((a, k) => a + PART[k][1], BUN), mark = (v) => { const i = el('i', 'mk ' + (v ? 'veg' : 'non')); i.setAttribute('role', 'img'); i.setAttribute('aria-label', v ? 'Vegetarian' : 'Not vegetarian'); return i; };
  let cur = [...HOUSE.crisp[2]], id = 'crisp', mine = false; const bd = $('#bd');
  Object.entries(HOUSE).forEach(([k, [n, d, l]]) => { const b = el('button'); b.type = 'button'; b.dataset.v = k; const t = el('span'); t.append(el('b', '', n), el('small', '', d)); b.append(mark(veg(l)), t, el('em', '', rs(cost(l)))); b.addEventListener('click', () => { cur = [...l]; id = k; mine = false; draw(); }); $('#house').append(b); });
  GROUP.forEach(([n, l]) => { const d = el('div'), c = el('div', 'chips'); d.append(el('h4', '', n), c); l.forEach((k) => { const b = el('button', '', '+ ' + PART[k][0]); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', `Add ${PART[k][0]}, ${rs(PART[k][1])}`); b.addEventListener('click', () => { if (cur.length >= MAXL) return; cur.push(k); draw(); }); c.append(b); }); $('#parts').append(d); });
  const nameNow = () => { const h = HOUSE[id], same = h && h[2].join() === cur.join(); if (same) return h[0] + (mine ? ', your crust' : ''); if (h && cur.length && h[2].some((k) => cur.includes(k))) return h[0] + ', your way'; return cur.length ? 'Your own' : 'A bun with nothing in it'; };
  const mouth = (c) => c < 6.6 ? 'One hand.' : c < 9.4 ? 'Two hands.' : c < 11.6 ? 'Two hands, open wide.' : c < 15 ? 'Press it first. Trust us.' : 'Bring a knife. Nobody will judge.';
  function draw() {
    bd.dataset.items = ['heel', ...cur, 'crown'].join(); const cm = cur.reduce((a, k) => a + PART[k][3], 5.8); $('#s-cm').textContent = cm.toFixed(1) + ' cm'; $('#s-mouth').textContent = mouth(cm); $('#s-name').textContent = nameNow();
    const list = $('#s-list'); list.innerHTML = ''; [...cur].map((k, i) => [k, i]).reverse().forEach(([k, i]) => { const li = el('li'), b = el('button', '', PART[k][0]); b.type = 'button'; b.style.cssText = `--c:${PART[k][4]};--t:${PART[k][5]}`; b.setAttribute('aria-label', 'Take out ' + PART[k][0]); b.addEventListener('click', () => { cur.splice(i, 1); draw(); }); li.append(b); list.append(li); });
    $('#s-hint').textContent = !cur.length ? 'Add something. Please.' : cur.length >= MAXL ? 'That is as high as our boxes go.' : 'Tap a layer to take it out.'; $$('#parts button').forEach((b) => { b.disabled = cur.length >= MAXL; });
    $$('#house button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === id && HOUSE[id][2].join() === cur.join()))); $('#s-price').textContent = rs(cost(cur)); const v = $('#s-veg'); v.innerHTML = ''; v.append(mark(veg(cur)), veg(cur) ? 'Vegetarian' : cur.some((k) => !PART[k][2] && k !== 'egg') ? 'Not vegetarian' : 'Has egg'); $('#s-said').textContent = ''; changed();
  }
  pressable(bd, $('#bd-press'), () => crunch(cur.some((k) => /crisp|aloo|paneer|noodle/.test(k)) ? 0.9 : 0.15));
  use.addEventListener('click', () => { cur = [...HOUSE.crisp[2]]; id = 'crisp'; mine = true; draw(); $('#stack').scrollIntoView(); });
  $('#s-add').addEventListener('click', () => { if (!cur.length) { $('#s-said').textContent = 'There is nothing in it yet.'; return; } const n = nameNow(), h = HOUSE[id] && HOUSE[id][2].join() === cur.join(); put(n + '|' + cur.join(), n, cost(cur), h ? '' : cur.map((k) => PART[k][0].toLowerCase()).join(', ')); $('#s-said').textContent = `${n} is in the bag.`; });

  /* ---------- the clock ---------- */
  const H = (k) => [HOUSE[k][0], cost(HOUSE[k][2])];
  const EIGHT = [
    ['Hostel gates are shut and the group is still talking. Someone says noodles, someone says burger.', ...H('noodle')],
    ['Cab drivers, nurses, and the boy who drops the newspapers. Nobody is in a hurry.', 'Fries and cutting chai', 90],
    ['Morning walkers, and people who have not slept yet. They share the bench.', H('egg')[0] + ' and chai', H('egg')[1] + 20],
    ['Offices are opening. Most of these leave in a bag.', H('paneer')[0] + ' and cold coffee', H('paneer')[1] + 80],
    ['Lunch. It is loud. Come at twelve or after two.', ...H('tower')],
    ['School bags on the floor, uniforms with chutney on them.', H('aloo')[0] + ' and chai', H('aloo')[1] + 20],
    ['Families, and the first long line of the day. It moves fast.', H('crisp')[0] + ' and fries', H('crisp')[1] + 70],
    ['Everybody who said they would only have one bite of yours.', H('smash')[0] + ' and fries', H('smash')[1] + 70],
  ];
  const SKY = [[0, '#1d1440'], [4.4, '#2a1a57'], [5.8, '#c4506a'], [6.8, '#ffb58c'], [8.5, '#ffe0a6'], [11, '#a8def2'], [15, '#a8def2'], [16.8, '#ffd891'], [18, '#ff9f73'], [19, '#b8395f'], [20.4, '#43205f'], [24, '#1d1440']];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const sky = (h) => { let i = 0; while (SKY[i + 1][0] < h) i++; const [a, A] = SKY[i], [b, B] = SKY[i + 1], k = (h - a) / (b - a), x = hex(A), y = hex(B); return x.map((v, j) => Math.round(v + (y[j] - v) * k)); };
  const clock = $('#clock'), ck = $('#ck'), range = $('#c-range'); let min = 0, slot = -1;
  function setTime(m, fromRange) {
    min = ((m % 1440) + 1440) % 1440; const h = min / 60, c = sky(h), L = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), lum = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]; clock.style.setProperty('--sky', `rgb(${c})`); clock.style.setProperty('--on', lum > 0.26 ? '#3a0c26' : '#fff');
    const day = h >= 6 && h < 18.4, k = day ? (h - 6) / 12.4 : ((h + 24 - 18.4) % 24) / 11.6; clock.style.setProperty('--x', 6 + k * 88 + '%'); clock.style.setProperty('--y', 66 - Math.sin(k * Math.PI) * 23 + '%'); clock.style.setProperty('--orb', day ? '#fff6cf' : '#efe6ff');
    $('#c-time').textContent = say(min); if (!fromRange) range.value = Math.round(min); range.setAttribute('aria-valuetext', say(min)); const s = Math.floor(h / 3); if (s !== slot) { slot = s; const e = EIGHT[s]; $('#c-who').textContent = e[0]; $('#c-what').textContent = e[1]; $('#c-price').textContent = rs(e[2]); $('#c-said').textContent = ''; } ck.dataset.min = min; changed();
  }
  range.addEventListener('input', () => setTime(+range.value, true)); $('#c-now').addEventListener('click', () => setTime(delhi()));
  let dragX = null, dragM = 0; ck.addEventListener('pointerdown', (e) => { if (e.button) return; dragX = e.clientX; dragM = min; ck.setPointerCapture?.(e.pointerId); }); ck.addEventListener('pointermove', (e) => { if (dragX !== null) setTime(dragM - (e.clientX - dragX) / ck.clientWidth * 620); }); ['pointerup', 'pointercancel'].forEach((k) => ck.addEventListener(k, () => { dragX = null; }));
  $('#c-add').addEventListener('click', () => { const e = EIGHT[slot]; put(e[1], e[1], e[2], ''); $('#c-said').textContent = `${e[1]}: in the bag.`; });

  /* ---------- the bag ---------- */
  let bag = [], how = 'take';
  function put(key, name, price, note) { const x = bag.find((b) => b.key === key); if (x) x.n++; else bag.push({ key, name, price, note, n: 1 }); drawBag(); }
  function drawBag() {
    const ul = $('#o-list'), n = bag.reduce((a, b) => a + b.n, 0), sum = bag.reduce((a, b) => a + b.n * b.price, 0); $('#bag-n').textContent = n; ul.innerHTML = '';
    if (!bag.length) { const li = el('li', 'none'); const a = el('a', '', 'Pick a burger'); a.href = '#stack'; li.append('Nothing in it yet. ', a, '.'); ul.append(li); }
    bag.forEach((b) => { const li = el('li'), t = el('div', '', b.name), s = el('span'), f = (txt, d, lab) => { const x = el('button', '', txt); x.type = 'button'; x.setAttribute('aria-label', `${lab} ${b.name}`); x.addEventListener('click', () => { b.n += d; if (b.n < 1) bag = bag.filter((q) => q !== b); drawBag(); }); return x; }; s.append(f('−', -1, 'One fewer'), el('b', '', b.n), f('+', 1, 'One more')); li.append(t, s, el('div', '', rs(b.n * b.price))); ul.append(li); });
    $('#o-sum').textContent = sum ? 'Total ' + rs(sum) : ''; note();
  }
  function note() {
    const nm = $('#o-name').value.trim(), w = $('#o-when').value.toLowerCase(), wh = $('#o-where').value.trim(), nt = $('#o-note').value.trim(), sum = bag.reduce((a, b) => a + b.n * b.price, 0);
    const l = bag.map((b) => `${b.n} × ${b.name}${b.note ? ` (${b.note})` : ''}`), first = how === 'take' ? 'I will pick this up ' + w : how === 'here' ? 'We are coming to eat, ' + w : `Please bring this ${wh ? 'to ' + wh : 'to me'}, ` + w;
    $('#o-msg').textContent = `Hello Ratjaga${nm ? ', this is ' + nm : ''}. Are you up?\n\n${l.length ? l.join('\n') + '\n\n' + first + '.' : 'I am hungry. What do you suggest?'}${nt ? '\nFor the cook: ' + nt : ''}${sum ? '\n\nTotal ' + rs(sum) : ''}`;
  }
  $('#how').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; how = b.dataset.v; press($('#how'), how); $('#o-where-f').hidden = how !== 'home'; note(); });
  ['#o-name', '#o-when', '#o-where', '#o-note'].forEach((s) => $(s).addEventListener('input', note));
  $('#o-send').addEventListener('click', () => { $('#o-said').textContent = 'On a real site this opens WhatsApp with the message ready. Here, nothing is sent.'; });
  $('#o-copy').addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText($('#o-msg').textContent); ok = true; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#o-msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } $('#o-said').textContent = ok ? 'Copied.' : 'The message is selected. Copy it from here.'; });

  draw(); setTime(delhi()); drawBag(); show();
})();
