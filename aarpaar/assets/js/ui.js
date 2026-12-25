/* Aarpaar (sample): the X-ray window and the coin count, the hand and its films,
   the pockets, the tear-off calendar and the envelope. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), html = document.documentElement;
  const clock = (m) => { const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  const menuBtn = $('.menu-btn'), links = $('#links');
  menuBtn.addEventListener('click', () => { const o = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  /* ---------- the pot: a window to drag, a wheel to turn, coins to count ---------- */
  const COINS = 7, pt = $('#pt'), lens = $('#p-lens'), pTurn = $('#p-turn'); let win = null, moved = 0, held = false;
  function place(x, y) { // in shares of the scene; the window keeps to the pot
    const wide = innerWidth > 860, W = pt.clientWidth, H = pt.clientHeight;
    const w = wide ? H * 0.43 : Math.min(W * 0.62, H * 0.66), h = wide ? H * 0.41 : H * 0.5;
    if (!win) { x = (wide ? 0.685 : 0.5) - w / W / 2; y = wide ? 0.375 : 0.33; }
    win = { x: clamp(x, wide ? 0.4 : 0, 1 - w / W), y: clamp(y, 0.02, 0.98 - h / H), w: w / W, h: h / H };
    Object.assign(lens.style, { left: win.x * 100 + '%', top: win.y * 100 + '%', width: win.w * 100 + '%', height: win.h * 100 + '%' });
    pt.dataset.win = [win.x, win.y, win.w, win.h].map((n) => n.toFixed(5)).join(','); changed();
  }
  place(); new ResizeObserver(() => { const wide = innerWidth > 860; if (wide !== place.wide || !held) win = null; place.wide = wide; place(win ? win.x : 0, win ? win.y : 0); }).observe(pt);
  function setTurn(v) { v = ((Math.round(v) + 540) % 360) - 180; pTurn.value = v; const now = +pt.dataset.turn || 0; let d = v - (((now + 180) % 360 + 360) % 360 - 180); if (d > 180) d -= 360; if (d < -180) d += 360; pt.dataset.turn = now + d; moved = Math.max(moved, Math.abs(now + d)); changed(); }
  pTurn.addEventListener('input', () => setTurn(+pTurn.value));
  let grab = null;
  lens.addEventListener('pointerdown', (e) => { if (e.button) return; held = true; grab = { x: e.clientX, y: e.clientY, wx: win.x, wy: win.y }; lens.setPointerCapture(e.pointerId); lens.classList.add('on'); e.stopPropagation(); });
  lens.addEventListener('pointermove', (e) => { if (grab) place(grab.wx + (e.clientX - grab.x) / pt.clientWidth, grab.wy + (e.clientY - grab.y) / pt.clientHeight); });
  for (const n of ['pointerup', 'pointercancel']) lens.addEventListener(n, () => { grab = null; lens.classList.remove('on'); });
  lens.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); held = true; place(win.x + k[0] * 0.02, win.y + k[1] * 0.03); } });
  let spin = null; // anywhere else on the scene turns the wheel
  pt.addEventListener('pointerdown', (e) => { if (e.button || e.target === lens) return; spin = { x: e.clientX, t: +pt.dataset.turn || 0 }; pt.setPointerCapture(e.pointerId); });
  pt.addEventListener('pointermove', (e) => { if (spin) setTurn(spin.t + (e.clientX - spin.x) * 0.55); });
  for (const n of ['pointerup', 'pointercancel']) pt.addEventListener(n, () => { spin = null; });
  $('#p-num').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const v = +b.dataset.v, s = $('#p-say'); press($('#p-num'), v); $('#p-num').classList.toggle('won', v === COINS);
    if (v === COINS) s.textContent = `Seven, and a key. ${moved > 25 ? 'You turned it first, and so do we.' : 'Turn it and you can be sure.'} There is a ten-rupee note too, but paper hardly shows.`;
    else if (v < COINS) s.textContent = moved > 25 ? 'More than that. Keep turning, and look for a coin lying flat.' : 'More than that. Turn the wheel. From here, some hide behind others.';
    else s.textContent = 'Fewer than that. Turn slowly and follow one coin at a time.';
  });

  /* ---------- the hand and its three films ---------- */
  const hd = $('#hd'), hTurn = $('#h-turn'), films = $('#h-films'), take = $('#h-take'), say = $('#h-say'), FULL = 3; let shots = [], found = false;
  const slots = Array.from({ length: FULL }, (_, i) => { const f = el('figure', 'film'); f.append(el('span', 'clip'), el('figcaption', '', `Film ${i + 1}`)); films.append(f); return f; });
  const clear = (a) => a >= 66 && a <= 106; // the angles at which the gap lines up with the rays
  hTurn.addEventListener('input', () => { hd.dataset.turn = hTurn.value; $('#h-deg').textContent = hTurn.value + '°'; changed(); });
  function flat(c, a) { // a plain drawing for browsers without 3D
    c.width = 420; c.height = 544; const g = c.getContext('2d'), k = Math.cos(a * Math.PI / 180); g.fillStyle = '#05080f'; g.fillRect(0, 0, 420, 544); g.strokeStyle = '#dbe5fa'; g.lineWidth = 17; g.lineCap = 'round';
    [[-54, 118], [-14, 84], [26, 104], [62, 168]].forEach(([x, y], i) => { const X = 210 + x * k + (1 - k) * i * 26, t = y + (1 - k) * i * 34, n = (400 - t) / 4; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(X, t + j * n + 10); g.lineTo(X, t + (j + 1) * n - 12); g.stroke(); } });
    g.lineWidth = 46; g.beginPath(); g.moveTo(210, 440); g.lineTo(210, 540); g.stroke();
    const at = { x: (210 + 26 * k + (1 - k) * 52) / 420, y: (104 + (1 - k) * 68 + 105) / 544 }; if (clear(a)) { g.strokeStyle = '#05080f'; g.lineWidth = 4; g.beginPath(); g.moveTo(at.x * 420 - 14, at.y * 544 + 8); g.lineTo(at.x * 420 + 14, at.y * 544 - 8); g.stroke(); } return at;
  }
  function reset() { shots = []; found = false; slots.forEach((f) => { $('canvas', f)?.remove(); $('.ring', f)?.remove(); f.className = 'film'; $('figcaption', f).textContent = `Film ${slots.indexOf(f) + 1}`; }); take.textContent = 'Take a picture'; say.textContent = 'Three new films. Turn the hand to any angle you like.'; }
  take.addEventListener('click', () => {
    if (shots.length >= FULL) { reset(); return; }
    const a = +hTurn.value, f = slots[shots.length], c = el('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `X-ray film of the hand turned ${a} degrees`); shots.push(a);
    const done = (at) => {
      f.prepend(c); f.classList.add('full'); $('figcaption', f).textContent = `Turned ${a}°`;
      const ok = clear(a), left = FULL - shots.length;
      if (ok) { found = true; const r = el('i', 'ring'); r.style.left = at.x * 100 + '%'; r.style.top = at.y * 100 + '%'; f.append(r); say.textContent = `There it is, a dark line across a bone in the ring finger. ${shots.some((s) => !clear(s)) ? 'It was there in your other film too, facing the wrong way.' : 'Now take one with the hand at 0° and look for it there.'}`; }
      else if (left) say.textContent = a < 30 ? 'Every bone looks whole. Now turn the hand on its side and take another.' : 'Not from here either. Turn it further, close to a right angle.';
      else say.textContent = found ? 'Same hand, same crack. Only one angle shows it.' : 'Three films and no crack. Start again and try near 90°.';
      if (!left) take.textContent = 'Start again';
    };
    if (html.classList.contains('gl-on')) { hd.scrollIntoView({ block: 'nearest', behavior: 'auto' }); document.dispatchEvent(new CustomEvent('take', { detail: { canvas: c, turn: a, done } })); changed(); } else done(flat(c, a));
  });

  /* ---------- pockets ---------- */
  const THINGS = { chain: 'Gold chain', phone: 'Phone', coins: 'Loose coins', pin: 'Safety pin' }, ct = $('#ct'), box = $('#c-off'); let off = [];
  Object.entries(THINGS).forEach(([k, n]) => { const b = el('button'); b.type = 'button'; b.dataset.v = k; b.append(el('b', '', n), el('span')); b.addEventListener('click', () => { off = off.includes(k) ? off.filter((x) => x !== k) : [...off, k]; pockets(); }); box.append(b); });
  function pockets() {
    $$('button', box).forEach((b) => { const o = off.includes(b.dataset.v); b.classList.toggle('gone', o); b.setAttribute('aria-pressed', String(o)); $('span', b).textContent = o ? 'Put back' : 'Take off'; });
    const n = 4 - off.length, w = ['', 'One thing', 'Two things', 'Three things', 'Four things'][n]; $('#c-say').textContent = n ? `${w} still on the film.` : 'All clear. Now only you are in the picture.'; ct.dataset.off = off.join(','); changed();
  }
  pockets();

  /* ---------- the calendar ---------- */
  const cl = $('#cl'), today = new Date(), fmt = (d) => `${d.getDate()} ${d.toLocaleString('en-IN', { month: 'long' })}`; $('#cl-flat').textContent = today.getDate(); $('#d-out b').textContent = fmt(today);
  const ahead = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
  const DOSE = { hand: ['Under 3 hours', 'Less than 0.001 mSv. Just the last few hours of one leaf.', 0], chest: ['About 10 days', `0.1 mSv. As much as you would get anyway between now and ${fmt(ahead(10))}.`, 10], back: ['About 6 months', `1.4 mSv. As much as you would get anyway by ${fmt(ahead(182))}. That is why we ask for a doctor’s slip.`, 182] };
  $('#d-pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v, d = DOSE[v]; press($('#d-pick'), v); cl.dataset.tear = ''; changed(); requestAnimationFrame(() => { cl.dataset.tear = v; changed(); }); $('#d-out b').textContent = d[0]; $('#d-out span').textContent = d[1]; $('#cl-flat').textContent = ahead(d[2]).getDate(); });

  /* ---------- the envelope: [name, price, pictures, has a side] ---------- */
  const PARTS = { hand: ['Hand', 400, 'two pictures', true], chest: ['Chest', 350, 'one picture', false], knee: ['Knee', 450, 'two pictures', true], back: ['Lower back', 600, 'two pictures', false] };
  const ev = $('#ev'); let part = 'hand', side = 'Right', day = 0, time = 0;
  Object.entries(PARTS).forEach(([k, p]) => { const b = el('button'); b.type = 'button'; b.dataset.v = k; b.append(el('b', '', p[0]), el('span', '', `₹${p[1]}, ${p[2]}`)); $('#b-part').append(b); });
  function delhi() { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), g = (t) => +p.find((x) => x.type === t).value; return { m: g('hour') * 60 + g('minute'), d: new Date(Date.UTC(g('year'), g('month') - 1, g('day'))) }; }
  const dayOf = (i) => new Date(delhi().d.getTime() + i * 864e5), TIMES = [510, 600, 690, 840, 960, 1080, 1170];
  const free = (i) => { const d = dayOf(i), sun = d.getUTCDay() === 0, now = delhi().m; return TIMES.filter((t) => (!sun || t < 780) && (i > 0 || t > now + 20) && (d.getUTCDate() * 7 + t) % 4 !== 1); };
  const label = (i) => { const d = dayOf(i), s = `${d.getUTCDate()} ${d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' })}`; return [i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleString('en-IN', { weekday: 'long', timeZone: 'UTC' }), s]; };
  for (let i = 0; i < 4; i++) { const b = el('button'); b.type = 'button'; b.dataset.v = i; const l = label(i); b.append(el('b', '', l[0]), el('span', '', l[1])); $('#b-day').append(b); }
  if (!free(0).length) { day = 1; $('#b-day button').disabled = true; } time = free(day)[0];
  function book() {
    press($('#b-part'), part); press($('#b-side'), side); press($('#b-day'), day); const p = PARTS[part]; $('#b-sidebox').hidden = !p[3];
    const t = $('#b-time'); t.textContent = ''; const f = free(day); if (!f.includes(time)) time = f[0]; f.forEach((m) => { const b = el('button', '', clock(m)); b.type = 'button'; b.dataset.v = m; b.setAttribute('aria-pressed', String(m === time)); t.append(b); });
    Object.assign(ev.dataset, { part, side: p[3] ? side : '', what: p[0], when: `${label(day)[1]}, ${clock(time)}`, name: $('#b-name').value.trim() });
    const n = $('#b-note'), preg = $('#b-preg').checked, slip = $('#b-slip').checked; n.className = 'b-note' + (preg ? ' stop' : '');
    n.textContent = preg ? 'Thank you for telling us. Please speak to your doctor before you come. We will not take a picture until they say so.' : slip ? 'Good. Bring the slip and any old films.' : 'Please ask a doctor first. We take an X-ray only when there is a reason for it.'; changed();
  }
  for (const [id, f] of [['#b-part', (v) => { part = v; }], ['#b-side', (v) => { side = v; }], ['#b-day', (v) => { day = +v; }], ['#b-time', (v) => { time = +v; }]]) $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { const again = id === '#b-time'; f(b.dataset.v); book(); if (again) $(`#b-time [data-v="${time}"]`)?.focus(); } });
  $('#b-name').addEventListener('input', book); $('#b-slip').addEventListener('change', book); $('#b-preg').addEventListener('change', book); book();
  const text = () => { const p = PARTS[part], n = $('#b-name').value.trim(); return `Namaste Aarpaar. ${n ? 'My name is ' + n + '. ' : ''}I would like an X-ray: ${p[3] ? side.toLowerCase() + ' ' + p[0].toLowerCase() : p[0].toLowerCase()}, ${label(day)[1]} at ${clock(time)}. ${$('#b-slip').checked ? 'I have a doctor’s slip.' : 'I do not have a doctor’s slip yet.'}${$('#b-preg').checked ? ' I am pregnant, or might be.' : ''}`; };
  $('#b-send').addEventListener('click', () => { $('#b-said').textContent = `On a real site this would open WhatsApp with: "${text()}"`; });
  $('#b-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text()); $('#b-said').textContent = 'Copied.'; } catch (e) { $('#b-said').textContent = text(); } });
})();
