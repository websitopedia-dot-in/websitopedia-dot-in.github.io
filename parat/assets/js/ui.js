/* Parat Bakers (sample): menu, Delhi clock and oven times, folding, the box,
   the cake, and the WhatsApp message preview. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (btns, on) => btns.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn.addEventListener('click', () => { const o = menu.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', menu).forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  // the day's six batches, minutes after midnight (sample times)
  const BATCH = {
    bread: { at: 420, name: 'Bread and pav', text: 'Milk bread, brown bread and pav in sheets of six. The first people here are usually walking a dog.', price: '₹40 a loaf', keep: 'until closing, the same day' },
    rusk: { at: 570, name: 'Rusks and atta biscuits', text: 'Baked twice, so they stay crisp in the tin and survive a dip in chai.', price: '₹80 for 250 g', keep: 'for 15 days, date on the packet' },
    patty: { at: 690, name: 'Patties', text: 'Paneer, vegetable and chicken. This tray is for lunch boxes and the school run.', price: '₹20 each', keep: 'until closing, the same day' },
    roll: { at: 990, name: 'Patties and cream rolls', text: 'The tea-time tray. Paneer, vegetable and chicken patties, and cream rolls filled once they are cool.', price: '₹20 each', keep: 'until closing, the same day' },
    nan: { at: 1110, name: 'Nankhatai and cookies', text: 'Ghee nankhatai with pistachio, and chocolate cookies. People smell this one from the bus stop.', price: '₹120 for 250 g', keep: 'for 10 days, date on the packet' },
    tin: { at: 1260, name: 'Your own tins', text: 'The last fire of the day is for the neighbourhood: plum cakes and atta biscuits made with what you brought us.', price: '₹90 a kilo', keep: 'never, it is yours' },
  };
  const order = Object.keys(BATCH), OPEN = 420, CLOSE = 1380;
  const clock = (m) => { const h = Math.floor(m / 60) % 24, p = h < 12 ? 'AM' : 'PM'; return `${h % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')} ${p}`; };
  const delhi = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); const g = (t) => +p.find((x) => x.type === t).value; return g('hour') * 60 + g('minute'); };
  const span = (m) => { const h = Math.floor(m / 60), r = m % 60; return [h && `${h} hour${h > 1 ? 's' : ''}`, r && `${r} minute${r > 1 ? 's' : ''}`].filter(Boolean).join(' '); };

  let picked = false;
  const oven = $('[data-view="oven"]'), rail = $$('.rail button');
  function pick(k, scroll) {
    const b = BATCH[k], btn = rail.find((x) => x.dataset.b === k);
    press(rail, btn); oven.dataset.batch = k; oven.dataset.time = clock(b.at);
    $('#b-name').textContent = b.name; $('#b-text').textContent = b.text; $('#b-price').textContent = b.price; $('#b-keep').textContent = b.keep;
    $('#b-left').hidden = !/same day/.test(b.keep);
    if (scroll) { const r = btn.parentElement; if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: btn.offsetLeft - r.clientWidth / 2 + btn.offsetWidth / 2, behavior: picked === 2 ? 'smooth' : 'auto' }); }
    changed();
  }
  rail.forEach((b) => b.addEventListener('click', () => { picked = 2; pick(b.dataset.b, true); }));

  function tick() {
    const m = delhi(), out = order.filter((k) => BATCH[k].at <= m).pop(), next = order.find((k) => BATCH[k].at > m), el = $('#now-next');
    $('#now-time').textContent = clock(m);
    const low = (s) => s.charAt(0).toLowerCase() + s.slice(1), fresh = out && m - BATCH[out].at <= 45 && m < CLOSE;
    rail.forEach((b) => { b.classList.toggle('is-now', fresh ? b.dataset.b === out : b.dataset.b === next); b.classList.toggle('is-out', !!fresh && b.dataset.b === out); });
    if (m < OPEN) el.innerHTML = `The shutter goes up at 7:00 AM. <b>Bread and pav come out first.</b>`;
    else if (m >= CLOSE) el.innerHTML = `We are closed for the night. <b>Bread and pav come out at 7:00 AM.</b>`;
    else if (fresh) el.innerHTML = m === BATCH[out].at ? `Out of the oven right now: <b>${low(BATCH[out].name)}</b>` : `Out of the oven ${span(m - BATCH[out].at)} ago: <b>${low(BATCH[out].name)}</b>`;
    else if (next) el.innerHTML = `Next out of the oven: <b>${low(BATCH[next].name)}, ${clock(BATCH[next].at)}</b>, in ${span(BATCH[next].at - m)}`;
    else el.innerHTML = `The oven is off for today. <b>The counter is open until 11:00 PM.</b>`;
    if (!picked) { picked = true; pick((fresh && out) || next || 'tin', true); setMood(m < 390 || m >= 1065); }
  }

  // the shop by day and after dark; it starts with whatever Delhi has now
  const hero = $('.hero'), market = $('[data-view="market"]'), mood = $('#mood');
  function setMood(night) { hero.dataset.mood = market.dataset.mood = night ? 'night' : 'day'; mood.setAttribute('aria-pressed', String(night)); mood.textContent = night ? 'See the shop by day' : 'See the shop after dark'; changed(); }
  // tell the flat drawing how much room the text and the clock bar take
  const copy = $('.hero-copy'), bar = $('.live');
  const room = () => { hero.style.setProperty('--art-top', copy.offsetHeight + 14 + 'px'); hero.style.setProperty('--art-bottom', bar.offsetHeight + 'px'); };
  room(); if (window.ResizeObserver) { const ro = new ResizeObserver(room); ro.observe(copy); ro.observe(bar); }
  mood.addEventListener('click', () => setMood(hero.dataset.mood !== 'night'));
  tick(); setInterval(tick, 15000);

  // folding: each fold in three triples the layers of butter
  const fold = $('[data-view="fold"]'), bF = $('#fold'), bB = $('#bake'), bR = $('#refold'), big = $('#big'), fT = $('#fold-text');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let n = 0, busy = false;
  const RAW = ['A slab of dough with butter in the middle.', 'Three layers. Roll it out and go again.', 'You can still count them.', 'Now it is thinner than a coin.', 'Each layer of butter is about as thin as paper.', 'Most bakers would rest the dough here.', 'This is where we stop.', 'The butter is starting to soak into the dough.', 'The layers have mostly gone. It is nearly bread.'];
  const BAKED = [['A butter biscuit', 'One layer has nothing to lift. Tasty, but not a patty.'], ['A flat cracker', 'Three layers slide about and the butter runs out.'], ['Chunky', 'Nine thick layers. It rises unevenly.'], ['Getting there', '27 layers. Good for a pie lid.'], ['A decent patty', '81 layers. Crisp, with a bite.'], ['Very good', '243 layers. It shatters when you bite it.'], ['That is ours', '729 layers. Tall, light, and all over your shirt.'], ['Too far', 'At 2,187 layers the butter melts into the dough and it barely lifts.'], ['It is bread now', '6,561 layers on paper, none in the oven.']];
  const cnt = (k) => Math.pow(3, k).toLocaleString('en-IN');
  function folded() {
    fold.dataset.folds = n; fold.dataset.bake = '0'; big.textContent = cnt(n); big.style.fontSize = n > 6 ? 'min(27vw, 440px)' : n > 4 ? '' : '';
    fT.innerHTML = `<b>${cnt(n)} layer${n ? 's' : ''} of butter.</b> ${RAW[n]}`; bF.disabled = n >= 8; bF.hidden = bB.hidden = false; bR.hidden = n === 0; changed();
  }
  bF.addEventListener('click', () => {
    if (busy || n >= 8) return; n += 1;
    if (reduce || !document.documentElement.classList.contains('gl-on')) return folded();
    busy = true; fold.dataset.folds = n; bF.disabled = bB.disabled = true; changed();
    setTimeout(() => { busy = false; bB.disabled = false; folded(); }, 1950);
  });
  bB.addEventListener('click', () => { if (busy) return; fold.dataset.bake = '1'; bF.hidden = bB.hidden = true; bR.hidden = false; fT.innerHTML = `<b>${BAKED[n][0]}.</b> ${BAKED[n][1]}`; changed(); });
  bR.addEventListener('click', () => { n = 0; folded(); bF.focus(); });

  // the box
  const ITEMS = [
    ['pp', 'Paneer patty', 25, 1], ['vp', 'Vegetable patty', 20, 1], ['cp', 'Chicken patty', 35, 0], ['cr', 'Cream roll', 25, 1],
    ['pine', 'Pineapple pastry', 50, 1], ['forest', 'Black forest pastry', 55, 1], ['ras', 'Rasmalai pastry', 65, 1], ['bro', 'Walnut brownie', 60, 0], ['muf', 'Chocolate chip muffin', 40, 0],
  ];
  const box = $('[data-view="box"]'), slots = Array(12).fill(''), ul = $('#items'), tie = $('#tie');
  ITEMS.forEach(([k, nm, pr, v]) => { const li = document.createElement('li'); li.dataset.k = k; li.innerHTML = `<i class="mk ${v ? 'v1' : 'n1'}" role="img" aria-label="${v ? 'Vegetarian' : 'Has egg or chicken'}"></i><b>${nm}</b><span class="p">${rs(pr)}</span><span class="step"><button type="button" data-d="-1" aria-label="Take out one ${nm.toLowerCase()}">&minus;</button><output>0</output><button type="button" data-d="1" aria-label="Add one ${nm.toLowerCase()}">+</button></span>`; ul.append(li); });
  const tally = () => ITEMS.map(([k, nm, pr]) => ({ k, nm, pr, n: slots.filter((s) => s === k).length })).filter((x) => x.n);
  let shut = false;
  function drawBox() {
    const t = tally(), c = t.reduce((a, x) => a + x.n, 0), sum = t.reduce((a, x) => a + x.n * x.pr, 0);
    box.dataset.items = slots.join(','); box.dataset.shut = shut ? '1' : '0';
    $('#box-n').textContent = c ? `${rs(sum)} for ${c}` : '0 of 12';
    $('#box-t').textContent = shut ? 'Tied. Your order is written out below' : c === 12 ? 'Full. Tie it before someone eats one' : c ? `${12 - c} place${c === 11 ? '' : 's'} left` : 'Pick something to start';
    tie.disabled = !c; tie.textContent = shut ? 'Open it again' : 'Tie it up';
    $$('li', ul).forEach((li) => { const q = slots.filter((s) => s === li.dataset.k).length; $('output', li).textContent = q; $('[data-d="-1"]', li).disabled = !q; $('[data-d="1"]', li).disabled = c >= 12; });
    changed(); message();
  }
  ul.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.closest('li').dataset.k; if (b.dataset.d === '1') { const i = slots.indexOf(''); if (i >= 0) slots[i] = k; } else { const i = slots.lastIndexOf(k); if (i >= 0) slots[i] = ''; } shut = false; drawBox(); });
  tie.addEventListener('click', () => { shut = !shut; drawBox(); });

  // the cake
  const cake = $('[data-view="cake"]'), C = { size: 'one', shape: 'round', flav: 'pine', msg: 'Happy Birthday Tara', cand: 5, cut: 0, lit: 1, egg: 'no' };
  let cakeIn = false;
  const FL = { pine: ['pineapple', 380], butter: ['butterscotch', 380], forest: ['black forest', 420], truffle: ['chocolate truffle', 480], ras: ['rasmalai', 520] };
  const SZ = { half: ['Half kg', 1, 'Feeds 4 to 6. Ready in 3 hours.'], one: ['1 kg', 1.9, 'Feeds 8 to 10. Ready in 3 hours.'], two: ['2 kg', 3.6, 'Feeds 18 to 20. Order a day ahead.'] };
  const cakePrice = () => Math.round((FL[C.flav][1] * SZ[C.size][1] + (C.shape === 'heart' ? 60 : 0)) / 10) * 10;
  const cakeName = () => `${SZ[C.size][0]} ${C.shape} ${FL[C.flav][0]} cake, ${C.egg === 'no' ? 'eggless' : 'with egg'}`;
  function drawCake() {
    cake.dataset.cake = JSON.stringify(C); $('#c-price').textContent = rs(cakePrice()); $('#c-sum').textContent = `${cakeName()}. ${SZ[C.size][2]}`;
    $('#c-cand-n').textContent = C.cand || 'None'; $('#c-cut').textContent = C.cut ? 'Put it back' : 'Cut a slice'; $('#c-cut').setAttribute('aria-pressed', String(!!C.cut));
    const bl = $('#c-blow'); bl.hidden = !C.cand; bl.textContent = C.lit ? 'Blow out the candles' : 'Light them again'; changed(); message();
  }
  [['#c-size', 'size'], ['#c-shape', 'shape'], ['#c-flav', 'flav'], ['#c-egg', 'egg']].forEach(([s, k]) => { const bs = $$('button', $(s)); bs.forEach((b) => b.addEventListener('click', () => { press(bs, b); C[k] = b.dataset.v; drawCake(); })); });
  $('#c-msg').addEventListener('input', (e) => { C.msg = e.target.value; drawCake(); });
  $('#c-cand').addEventListener('input', (e) => { C.cand = +e.target.value; C.lit = 1; drawCake(); });
  $('#c-cut').addEventListener('click', () => { C.cut = C.cut ? 0 : 1; if (C.cut) C.lit = 0; drawCake(); });
  $('#c-blow').addEventListener('click', () => { C.lit = C.lit ? 0 : 1; drawCake(); });
  $('#c-add').addEventListener('click', () => { cakeIn = true; message(); });

  // the message the shop would get
  const form = $('#form'), bubble = $('#bubble'), msg = $('#form-msg');
  function message() {
    if (!form) return;
    const t = tally(), lines = []; let sum = 0;
    if (t.length) { lines.push('Snack box:'); t.forEach((x) => { lines.push(`${x.n} × ${x.nm}`); sum += x.n * x.pr; }); }
    if (cakeIn) { if (lines.length) lines.push(''); lines.push(cakeName()); if (C.msg.trim()) lines.push(`Write: “${C.msg.trim()}”`); if (C.cand) lines.push(`${C.cand} candle${C.cand > 1 ? 's' : ''}`); sum += cakePrice(); }
    if (!lines.length) { bubble.textContent = 'Fill a box or choose a cake above, and your order will write itself here.'; return; }
    const send = form.how.value === 'send', who = form.elements.name.value.trim(), fee = send && sum < 300 ? 30 : 0;
    lines.push('', `${send ? 'Please send it' : 'I will pick it up'} ${form.day.value.toLowerCase()}, ${form.slot.value}.`); if (fee) lines.push('Delivery ₹30'); lines.push(`Total ${rs(sum + fee)}`); if (who) lines.push('', who);
    bubble.textContent = lines.join('\n');
  }
  form.addEventListener('input', message); form.addEventListener('change', message);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = ['name', 'phone'].map((k) => form.elements[k]).filter((f) => { const x = f.name === 'phone' ? f.value.replace(/\D/g, '').length < 10 : !f.value.trim(); f.classList.toggle('bad', x); f.setAttribute('aria-invalid', String(x)); return x; });
    const empty = !tally().length && !cakeIn; msg.classList.toggle('err', bad.length > 0 || empty);
    if (bad.length) { msg.textContent = bad[0].name === 'name' ? 'Please add your name.' : 'Please add a phone number with at least 10 digits.'; bad[0].focus(); return; }
    if (empty) { msg.textContent = 'Your order is empty. Fill a box or choose a cake first.'; return; }
    message(); msg.textContent = `Thank you, ${form.elements.name.value.trim()}. On the real site this would open WhatsApp with the message ready to send. This is a demo, so nothing was sent.`;
  });
  drawBox(); drawCake();
})();
