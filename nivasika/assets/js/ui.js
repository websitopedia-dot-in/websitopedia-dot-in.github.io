/* Nivasika Developers (sample): menu, build stages, layout parts, flat plans,
   EMI calculator and the demo site visit form. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn?.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  $$('#menu a').forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  // build stages in the hero
  const STAGES = {
    1: '<b>Foundation.</b> Soil test, piling and a reinforced raft come first, checked by an outside engineer before a single column goes up.',
    2: '<b>Structure.</b> One concrete slab about every ten days. The tower crane lifts the steel, and you get photos of each new floor.',
    3: '<b>Finishing.</b> Block walls, UPVC windows, balconies with glass rails, and the lift room and water tank on the roof.',
    4: '<b>Handover.</b> Gardens planted, lights on, keys in your hand, with the completion papers and a one-year care team.',
  };
  const hero = $('.hero'), heroView = $('[data-view="hero"]'), stageText = $('#stage-text'), bar = $('.stage-bar i');
  const stageBtns = $$('.stage-btns button');
  let auto = !reduce, timer = 0, stage = 1;
  function setStage(n) {
    stage = n;
    hero.dataset.stage = n; heroView.dataset.stage = n;
    stageBtns.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.stage === n)));
    stageText.innerHTML = STAGES[n];
    bar.style.width = `${n * 25}%`;
    changed();
  }
  stageBtns.forEach((b) => b.addEventListener('click', () => { auto = false; clearInterval(timer); setStage(+b.dataset.stage); }));
  if (auto) timer = setInterval(() => { if (!document.hidden) setStage((stage % 4) + 1); }, 4800);

  // layout plan parts
  const ZONES = {
    '': 'A 30 ft ring road runs round the inside of the wall, so no car ever needs to cross the park.',
    towers: '<b>Two towers</b> of 2 and 3 BHK flats with stilt parking, two lifts each and a power backup room.',
    villas: '<b>Ten duplex villas</b> on 30 ft lanes, each with a private garden and a car porch.',
    club: '<b>The clubhouse</b> has a gym, a party hall, indoor games and a pool with a kids’ pool beside it.',
    park: '<b>A one-acre park</b> with a jogging track, a children’s play area and shade trees all round.',
    gate: '<b>One gate</b> with a boom barrier, a security cabin manned day and night, and CCTV along the wall.',
  };
  const planView = $('[data-view="plan"]'), zoneText = $('#zone-text');
  $$('.chips button').forEach((b) => b.addEventListener('click', () => {
    const z = planView.dataset.zone === b.dataset.zone ? '' : b.dataset.zone;
    planView.dataset.zone = z;
    $$('.chips button').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.zone === z)));
    zoneText.innerHTML = ZONES[z];
    changed();
  }));

  // flat plans
  const UNITS = {
    '2bhk': { name: '2 BHK flat', note: 'Two bedrooms on the quiet side, a living and dining room that opens to a full-width balcony.', area: 'about 770 sq ft', extra: '128 sq ft', face: 'East or west', price: '₹42 lakh' },
    '3bhk': { name: '3 BHK flat', note: 'A separate dining room by the kitchen, a master bedroom with its own bath, and two more bedrooms.', area: 'about 1,130 sq ft', extra: '166 sq ft', face: 'East or north', price: '₹62 lakh' },
    villa: { name: 'Villa, ground floor', note: 'A sit-out garden, pooja room and guest bedroom downstairs, and three more bedrooms upstairs. About 2,400 sq ft in all.', area: 'about 1,130 sq ft', extra: 'Garden and car porch', face: 'East', price: '₹1.35 crore' },
  };
  const unitView = $('[data-view="unit"]'), info = $('#unit-info');
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    const u = b.dataset.unit;
    unitView.dataset.unit = u;
    $$('.tabs button').forEach((c) => c.setAttribute('aria-selected', String(c === b)));
    for (const [k, v] of Object.entries(UNITS[u])) { const el = $(`[data-f="${k}"]`, info); if (el) el.textContent = v; }
    $('[data-f="extra"]', info).previousElementSibling.textContent = u === 'villa' ? 'Outside' : 'Balcony';
    changed();
  }));

  // EMI calculator
  const emi = $('#emi-form');
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  function calc() {
    const f = Object.fromEntries([...new FormData(emi)].map(([k, v]) => [k, +v]));
    const loan = f.price * (1 - f.down / 100);
    const r = f.rate / 1200, n = f.years * 12;
    const m = r ? loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : loan / n;
    $('[data-o="price"]').textContent = inr(f.price);
    $('[data-o="down"]').textContent = `${f.down}% (${inr(f.price * f.down / 100)})`;
    $('[data-o="rate"]').textContent = `${f.rate.toFixed(1)}%`;
    $('[data-o="years"]').textContent = `${f.years} years`;
    $('#emi-val').textContent = inr(m);
    $('#emi-loan').textContent = inr(loan);
    $('#emi-int').textContent = inr(m * n - loan);
  }
  emi.addEventListener('input', calc);
  calc();

  // site visit form (demo)
  const form = $('#visit-form'), msg = $('#visit-msg'), keyView = $('[data-view="key"]');
  const d = form.elements.date;
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  d.min = today.toISOString().slice(0, 10);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    for (const el of [form.elements.name, form.elements.phone, d]) {
      const bad = !el.value.trim() || (el === form.elements.phone && el.value.replace(/\D/g, '').length < 10);
      el.classList.toggle('bad', bad);
      if (bad) ok = false;
    }
    if (!ok) { msg.classList.remove('ok'); msg.textContent = 'Please fill in your name, a 10-digit phone number and a date.'; return; }
    const when = new Date(d.value + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    msg.classList.add('ok');
    msg.textContent = `Thank you, ${form.elements.name.value.trim().split(' ')[0]}. Your visit is noted for ${when}. (Demo only, nothing was sent.)`;
    keyView.dataset.done = '1';
    changed();
  });
})();
