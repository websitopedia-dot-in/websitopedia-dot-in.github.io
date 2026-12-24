/* Mabbugiri Coffee Growers' Cluster (sample): menu, sun slider, garden layers,
   months, shared centre steps, lot size, altitude line and the demo form.
   Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const num = (n) => Math.round(n).toLocaleString('en-IN');

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  const shut = () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', () => { const o = menu.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', menu).forEach((a) => a.addEventListener('click', shut));

  // the sun over the valley: sky colours by the hour
  const SKY = [
    [5.0, '#0d1a36', '#2a3f66', '#76799c'], [6.2, '#1f3866', '#7a6f98', '#ffb27a'], [8.0, '#1f5f92', '#5e9cc0', '#f3e0c4'],
    [10.5, '#17609a', '#4d9ac6', '#cfe6ec'], [15.0, '#17609a', '#559fc6', '#d9e6dd'], [17.6, '#2e3568', '#97628a', '#ff9f66'], [18.5, '#131a3c', '#443a68', '#a3627c'],
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const SAY = [
    [5.8, '<b>Before dawn.</b> Mist fills the valley. A few lamps are lit in the houses on the slope.'],
    [7.0, '<b>Sunrise.</b> The sun comes up over a white sea. Only the hilltops show.'],
    [9.3, '<b>Morning.</b> The clouds begin to lift and the pickers go out to the rows.'],
    [12.0, '<b>Late morning.</b> The valley opens. Yellow niger flowers show between the fields.'],
    [16.6, '<b>Afternoon.</b> The coffee stays cool under its shade trees while the fields below are in full sun.'],
    [18.0, '<b>Evening.</b> Baskets come down to the shared centre to be weighed.'],
    [99, '<b>Nightfall.</b> The pulper runs by lamplight and the mist comes back.'],
  ];
  const root = document.documentElement, valley = $('[data-view="valley"]'), hourIn = $('#hour'), hourOut = $('#hour-out'), hourText = $('#hour-text');
  let said = '';
  function setHour(h) {
    let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
    const c = [1, 2, 3].map((k) => mix(a[k], b[k], t));
    ['--sky1', '--sky2', '--sky3'].forEach((k, j) => root.style.setProperty(k, c[j]));
    valley.dataset.mid = c[1]; valley.dataset.hz = c[2]; valley.dataset.hour = h.toFixed(3);
    const m = Math.round(h * 60), hh = Math.floor(m / 60);
    hourOut.textContent = `${((hh + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
    hourIn.setAttribute('aria-valuetext', hourOut.textContent);
    hourIn.style.setProperty('--p', ((h - 5) / 13.5 * 100) + '%');
    const s = SAY.find((x) => h < x[0])[1]; if (s !== said) { said = s; hourText.innerHTML = s; }
    changed();
  }
  // on arrival the sun rises once, from five o'clock to sunrise
  let rise = 0;
  const stopRise = () => { cancelAnimationFrame(rise); rise = 0; };
  hourIn.addEventListener('input', () => { stopRise(); setHour(parseFloat(hourIn.value)); });
  if (reduce) setHour(6.2);
  else {
    setHour(5); let t0 = 0;
    const step = (now) => {
      if (!root.classList.contains('gl-on') && now < 4000) { rise = requestAnimationFrame(step); return; }
      t0 ||= now; const k = Math.min(1, (now - t0) / 5200), e = k * k * (3 - 2 * k), h = 5 + 1.25 * e;
      hourIn.value = h; setHour(h);
      rise = k < 1 ? requestAnimationFrame(step) : 0;
    };
    rise = requestAnimationFrame(step);
  }

  // the garden's layers
  const LAYERS = {
    all: ['A garden in four layers', 'Tall trees above, pepper on their trunks, coffee in the shade below, and roots and leaves on the ground. If one crop has a poor year, the others still bring something in.'],
    canopy: ['Shade trees', 'Jackfruit, mango and silver oak take the strong sun, so the coffee stays cool and the cherries ripen slowly. Their leaves fall and feed the soil, and the fruit goes to the local market.'],
    pepper: ['Pepper vines', 'Pepper climbs the trunks, so it needs no land of its own. It gives the family a second crop to sell from the same trees.'],
    coffee: ['Coffee', 'Arabica bushes, kept low enough to pick by hand. Cherries on one branch ripen at different times, so each bush is visited again and again.'],
    ground: ['Turmeric and soil', 'Turmeric and ginger grow in the gaps. Fallen leaves stay where they land, which holds water in the red soil through the dry months.'],
  };
  const garden = $('[data-view="garden"]'), layerText = $('#layer-text'), layerBtns = $$('.layers button');
  layerBtns.forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.layer; garden.dataset.layer = k;
    layerBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    layerText.querySelector('h3').textContent = LAYERS[k][0]; layerText.querySelector('p').textContent = LAYERS[k][1];
    changed();
  }));

  // the year on a branch
  const YEAR = {
    1: ['January: the last cherries', 'The final round of picking. Every cherry comes off, so pests have nothing to live on.', 'Coffee dries on the beds and the store fills up.', 'pick'],
    2: ['February: a rest', 'Bushes are pruned and old stems come out. The branch is bare.', 'The lot is weighed and shown to buyers, and members are paid.', 'dry'],
    3: ['March: first flowers', 'A light shower wakes the buds. White flowers open and smell of jasmine.', 'Members plan the shade trees and order seedlings.', 'bloom'],
    4: ['April: full bloom', 'The whole slope turns white for a few days. Bees do the work.', 'Training days: pruning, compost and picking.', 'bloom'],
    5: ['May: pinheads', 'The flowers drop and tiny green fruit stays behind.', 'Pits are dug and compost is made ready for the rains.', 'dry'],
    6: ['June: the rains come', 'Fruit begins to swell. New seedlings go into the ground.', 'Seedlings are handed out from the shared nursery.', 'rain'],
    7: ['July: heavy rain', 'The coffee drinks it in. Weeds are cut by hand and left as mulch.', 'The members\u2019 meeting looks at the accounts.', 'rain'],
    8: ['August: green and hard', 'The beans form inside the fruit.', 'The pulper and tanks are repaired before the season.', 'rain'],
    9: ['September: almost full size', 'Shade branches are trimmed to let in a little more light.', 'Growers estimate their crop, so buyers know what to expect.', 'rain'],
    10: ['October: colour begins', 'Green turns to yellow and orange. Nobody picks yet.', 'The season opens: members agree the price before the first basket.', 'dry'],
    11: ['November: first picking', 'The first red cherries are ready on the lower slopes.', 'The shared centre starts up. Every basket is weighed and written down.', 'pick'],
    12: ['December: the big picking', 'Families pick by hand and come back to the same bush several times, taking only the red cherries.', 'The shared centre runs every evening, so no cherry waits overnight.', 'pick'],
  };
  const year = $('#year'), branch = $('[data-view="branch"]'), mt = $('#month-text'), mBtns = $$('.months button');
  mBtns.forEach((b) => b.addEventListener('click', () => {
    const y = YEAR[b.dataset.month]; branch.dataset.month = b.dataset.month; year.dataset.season = y[3];
    mBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    mt.querySelector('h3').textContent = y[0];
    const p = $$('p', mt); [y[1], y[2]].forEach((t, i) => { p[i].lastChild.textContent = t; });
    changed();
  }));

  // the shared centre
  const centre = $('[data-view="centre"]'), sBtns = $$('.stations button'), whole = $('#whole');
  const setStep = (n) => { centre.dataset.step = n; sBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.step === String(n)))); whole.hidden = n === 0; changed(); };
  sBtns.forEach((b) => b.addEventListener('click', () => setStep(centre.dataset.step === b.dataset.step ? 0 : +b.dataset.step)));
  whole.addEventListener('click', () => { setStep(0); sBtns[0].focus({ preventScroll: true }); });

  // one lot
  const lot = $('[data-view="lot"]'), gIn = $('#growers'), gOut = $('#grow-out'), F = (k) => $(`#lot-nums [data-f="${k}"]`);
  function setLot() {
    const n = +gIn.value, kg = n * 120; lot.dataset.growers = n; gOut.textContent = n;
    gIn.style.setProperty('--p', ((n - 5) / 95 * 100) + '%');
    F('kg').textContent = num(kg) + ' kg'; F('sacks').textContent = num(kg / 40);
    F('veh').textContent = kg <= 1500 ? 'one pickup' : kg <= 5000 ? 'one small truck' : 'one lorry';
    changed();
  }
  gIn.addEventListener('input', setLot); setLot();

  // altitude line: the page goes downhill with the coffee
  const alt = $('#altim'), altB = $('b', alt), marks = $$('[data-alt]');
  let tick = 0;
  function altitude() {
    tick = 0; const y = innerHeight * 0.45; let i = 0;
    const tops = marks.map((m) => m.getBoundingClientRect());
    while (i < marks.length - 1 && tops[i + 1].top < y) i++;
    const a = +marks[i].dataset.alt, b = i < marks.length - 1 ? +marks[i + 1].dataset.alt : a, r = tops[i], k = Math.min(1, Math.max(0, (y - r.top) / r.height));
    const v = i === marks.length - 1 ? 900 * (1 - Math.min(1, k * 1.5)) : marks[i + 1].dataset.alt === '0' ? a : a + (b - a) * k;
    altB.textContent = num(Math.round(v / 10) * 10) + ' m'; alt.style.setProperty('--a', (1 - v / 1100).toFixed(3));
  }
  const ask = () => { tick ||= requestAnimationFrame(altitude); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); altitude();

  // demo form
  const form = $('#join-form'), msg = $('#form-msg'), send = $('#send');
  const LABEL = { grow: 'Send my request to join', buy: 'Ask for a price and sample', visit: 'Ask for a visit' };
  const DONE = { grow: 'someone from the cluster would call you about joining before the next season', buy: 'we would send you a price and a sample of the lot', visit: 'we would call you to fix the day and tell you the way' };
  function setWho(w) { form.elements.who.value = w; $$('.extra', form).forEach((x) => { x.hidden = x.dataset.for !== w; }); send.textContent = LABEL[w]; }
  $$('[name="who"]', form).forEach((r) => r.addEventListener('change', () => setWho(r.value)));
  $$('[data-who]').forEach((a) => a.addEventListener('click', () => setWho(a.dataset.who)));
  form.elements.day.min = new Date().toISOString().slice(0, 10);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = form.elements.name, p = form.elements.phone, digits = p.value.replace(/\D/g, '');
    n.removeAttribute('aria-invalid'); p.removeAttribute('aria-invalid');
    if (!n.value.trim()) { msg.textContent = 'Please write your name.'; n.setAttribute('aria-invalid', 'true'); n.focus(); return; }
    if (digits.length < 10) { msg.textContent = 'Please write a phone number with at least 10 digits.'; p.setAttribute('aria-invalid', 'true'); p.focus(); return; }
    msg.textContent = `Thank you, ${n.value.trim()}. On a real site, ${DONE[form.elements.who.value]}. This demo sent nothing.`;
    msg.classList.add('ok');
  });
})();
