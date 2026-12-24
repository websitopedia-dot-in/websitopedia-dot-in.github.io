/* Chelama Drinking Water (sample): menu, rain button, the drop's scroll,
   cleaning switches, jar checks, jar calculator and the demo form.
   Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const num = (n) => Math.round(n).toLocaleString('en-IN');
  const press = (btns, on) => btns.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  const shut = () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', () => { const o = menu.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', menu).forEach((a) => a.addEventListener('click', shut));

  // rain on the hills
  const hero = $('.hero'), river = $('[data-view="river"]'), rain = $('#rain'), rainText = $('#rain-text');
  const SAY = {
    dry: '<b>The dry months.</b> The river looks empty. The water is still there, under the sand.',
    storm: '<b>Rain on the hills.</b> It runs off the bare granite and into the river bed.',
    after: '<b>The river is back.</b> Some of this water will sink in and be there next summer.',
  };
  let timer = 0, touched = false;
  const sky = (s) => { hero.dataset.sky = s; rainText.innerHTML = SAY[s]; };
  function setRain(on) {
    clearTimeout(timer);
    river.dataset.rain = on ? '1' : '0';
    rain.setAttribute('aria-pressed', String(on));
    $('span', rain).textContent = on ? 'Dry it out' : 'Let it rain';
    if (!on) sky('dry');
    else if (reduce) sky('after');
    else { sky('storm'); timer = setTimeout(() => sky('after'), 16000); }
    changed();
  }
  document.addEventListener('raindone', () => { clearTimeout(timer); if (river.dataset.rain === '1') sky('after'); });
  rain.addEventListener('click', () => { touched = true; setRain(river.dataset.rain !== '1'); });
  // shown once by itself, if nobody has pressed the button
  if (!reduce) setTimeout(() => { if (!touched && scrollY < innerHeight * 0.4 && !document.hidden) setRain(true); }, 7500);

  // the drop follows the scroll
  const ground = $('[data-view="ground"]'), steps = $$('.step');
  let marks = [];
  function measure() {
    marks = steps.map((s) => { const r = s.getBoundingClientRect(); return [r.top + scrollY + r.height / 2 - innerHeight / 2, parseFloat(s.dataset.p)]; });
    if (marks.length) { marks[0][0] -= 0; }
  }
  function follow() {
    if (!marks.length) return;
    const y = scrollY; let p = marks[0][1];
    if (y <= marks[0][0]) { const from = marks[0][0] - innerHeight * 0.7; p = Math.max(0, Math.min(1, (y - from) / (innerHeight * 0.7))) * marks[0][1]; }
    else if (y >= marks[marks.length - 1][0]) p = 1;
    else for (let i = 0; i < marks.length - 1; i++) { const [a, pa] = marks[i], [b, pb] = marks[i + 1]; if (y >= a && y <= b) { p = pa + (pb - pa) * ((y - a) / (b - a)); break; } }
    ground.dataset.p = p.toFixed(4);
  }
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', () => { measure(); follow(); });
  addEventListener('load', () => { measure(); follow(); });
  document.fonts?.ready.then(() => { measure(); follow(); });
  measure(); follow();

  // cleaning switches
  const THRU = [
    ['Muddy', 'mud and grit'], ['Off colour, with a smell', 'colour and smell'], ['Salty', 'salts from the rock'], ['Not safe', 'germs'], ['Clean today, not next week', 'new germs, once the jar has stood for a while'],
  ];
  const clean = $('[data-view="clean"]'), sw = $$('.jobs button'), out = $('.jobs .out');
  function glass() {
    const off = sw.filter((b) => b.getAttribute('aria-checked') === 'false').map((b) => +b.dataset.step);
    clean.dataset.off = off.join(',');
    sw.forEach((b) => b.closest('li').classList.toggle('off', b.getAttribute('aria-checked') === 'false'));
    out.classList.toggle('bad', off.length > 0);
    const list = off.map((i) => THRU[i][1]), join = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];
    $('#glass-h').textContent = !off.length ? 'Clear' : off.length === 1 ? THRU[off[0]][0] : off.length === 5 ? 'Straight from the bore' : 'Not ready to drink';
    $('#glass-p').textContent = off.length ? `Now in the glass: ${join}.` : 'All five steps are on. Nothing is left floating in the glass.';
    changed();
  }
  sw.forEach((b) => b.addEventListener('click', () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); glass(); }));

  // looks at the jar
  const LOOK = {
    all: ['Twenty litres, sealed', 'Tap a button to go in close, or drag the jar to turn it.'],
    seal: ['The seal', 'The printed sleeve should be whole and the cap should crack when you first twist it. If the sleeve is torn or the cap turns freely, send the jar back.'],
    batch: ['Batch and dates', 'Every jar carries a batch number, the day it was filled and a use-before date. Tell us the batch number and we can say which day and which shift filled it.'],
    label: ['The licence', 'Look for the FSSAI licence number. The ISI mark has not been compulsory on packaged water since October 2024, so the licence number is the one to check. The real number goes here.'],
    pour: ['Pour a glass', 'The jar rides in a tipping stand, so nobody has to lift twenty litres. Lean it and stop when the glass is full.'],
  };
  const jar = $('[data-view="jar"]'), looks = $$('.looks button'), lookText = $('#look-text');
  let poured = 0;
  looks.forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.look, back = k !== 'pour' && b.getAttribute('aria-pressed') === 'true', use = back ? 'all' : k;
    press(looks.filter((x) => x.dataset.look !== 'pour'), back || k === 'pour' ? null : b);
    jar.dataset.look = use === 'pour' ? 'all' : use;
    if (use === 'pour') jar.dataset.pour = String(++poured);
    lookText.innerHTML = `<h3>${LOOK[use][0]}</h3><p>${LOOK[use][1]}</p>`;
    changed();
  }));

  // how many jars
  const PLACES = {
    home: { label: 'People at home', min: 1, max: 15, step: 1, val: 4, jars: (n) => n * 3 * 7 / 20, unit: 'a week', often: 1, why: (n) => `${n} ${n === 1 ? 'person' : 'people'}, about 3 litres each a day for drinking and cooking.` },
    office: { label: 'People at work', min: 5, max: 200, step: 5, val: 30, jars: (n) => n * 2 / 20, unit: 'a day', often: 0, why: (n) => `${n} people, about 2 litres each in a working day.` },
    tiffin: { label: 'Customers a day', min: 20, max: 600, step: 20, val: 160, jars: (n) => n * 0.4 / 20, unit: 'a day', often: 0, why: (n) => `${num(n)} customers, about two glasses each.` },
    function: { label: 'Guests', min: 50, max: 800, step: 10, val: 300, jars: (n) => n / 20, unit: 'for the day', often: 2, why: (n) => `${num(n)} guests, about 1 litre each through a meal and the evening.` },
  };
  const places = $('[data-view="places"]'), tabs = $$('.tabs button'), who = $('#who');
  let place = 'home', count = 5;
  function need() {
    const p = PLACES[place], n = +who.value; count = Math.max(1, Math.ceil(p.jars(n) - 1e-9));
    const w = count === 1 ? 'jar' : 'jars';
    $('#who-out').textContent = num(n); $('#jars-n').textContent = count; $('#jars-t').textContent = `${w} ${p.unit}`; $('#jars-why').textContent = p.why(n);
    $('#take-n').textContent = `Order ${count} ${w}`; $('#price').textContent = `about ₹${num(count * 40)} at a sample price of ₹40 a jar`;
    who.style.setProperty('--f', ((n - p.min) / (p.max - p.min) * 100) + '%');
    places.dataset.jars = count; places.dataset.place = place; changed();
  }
  tabs.forEach((b) => b.addEventListener('click', () => {
    place = b.dataset.place; press(tabs, b);
    const p = PLACES[place]; p.keep ??= p.val; who.min = p.min; who.max = p.max; who.step = p.step; who.value = p.keep; $('#who-label').textContent = p.label; need();
  }));
  who.addEventListener('input', () => { PLACES[place].keep = +who.value; need(); });
  need();

  // demo form
  const form = $('#form'), msg = $('#form-msg');
  const kind = () => { const k = form.kind.value; $$('[data-for]', form).forEach((d) => { d.hidden = d.dataset.for !== k; }); };
  $$('[name="kind"]', form).forEach((r) => r.addEventListener('change', kind));
  $('#take').addEventListener('click', () => { form.kind.value = 'jars'; kind(); $('#f-jars').value = count; $('#f-often').selectedIndex = PLACES[place].often; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = ['name', 'phone'].map((n) => form.elements[n]).filter((f) => { const x = f.name === 'phone' ? f.value.replace(/\D/g, '').length < 10 : !f.value.trim(); f.classList.toggle('bad', x); f.setAttribute('aria-invalid', String(x)); return x; });
    msg.classList.toggle('err', bad.length > 0);
    if (bad.length) { msg.textContent = bad[0].name === 'name' ? 'Please add your name.' : 'Please add a phone number with at least 10 digits.'; bad[0].focus(); return; }
    const k = form.kind.value, what = k === 'jars' ? `${form.jars.value} jars, ${form.often.value.toLowerCase()}` : k === 'bottles' ? `${form.cases.value} cases of ${form.size.value}` : 'selling our water';
    msg.textContent = `Thank you, ${form.elements.name.value.trim()}. On the real site this would send us: ${what}. This is a demo, so nothing was sent.`;
  });
})();
