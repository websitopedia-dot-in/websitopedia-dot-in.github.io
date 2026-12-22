/* Tarangika Exim (sample): menu, shipment stages, trade routes, container
   load calculator and the demo enquiry form. Nothing is sent anywhere. */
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

  // shipment stages in the hero
  const STAGES = {
    1: '<b>Source.</b> We buy from farmers, mills and makers we know, and trucks bring the goods to the port yard in sealed containers.',
    2: '<b>Inspect.</b> Our team opens and checks a sample of cartons, and an outside agency can test the lot before the container is sealed.',
    3: '<b>Load.</b> The quay crane lifts each container onto the ship, and you get the container and seal numbers on WhatsApp.',
    4: '<b>Sail.</b> The ship leaves with your bill of lading issued. We follow it to your port and help you clear the goods there.',
  };
  const DWELL = { 1: 5200, 2: 6000, 3: 9000, 4: 7000 };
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
  function next() {
    timer = setTimeout(() => {
      if (!auto) return;
      if (!document.hidden) setStage((stage % 4) + 1);
      next();
    }, DWELL[stage]);
  }
  stageBtns.forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); setStage(+b.dataset.stage); }));
  if (auto) next();

  // trade routes
  const ROUTES = {
    '': { name: 'All routes', port: 'Krishnapatnam, India', days: '7 to 38 days', goods: 'Rice, seafood, spices, granite' },
    gulf: { name: 'Gulf', port: 'Jebel Ali, Dubai', days: '7 to 10 days', goods: 'Rice, spices, granite' },
    sea: { name: 'South-East Asia', port: 'Singapore', days: '8 to 12 days', goods: 'Shrimp, textiles, granite' },
    east: { name: 'China & East Asia', port: 'Shanghai, China', days: '14 to 18 days', goods: 'Granite, seafood; machinery parts in' },
    africa: { name: 'East Africa', port: 'Mombasa, Kenya', days: '12 to 16 days', goods: 'Rice, textiles, pulses' },
    europe: { name: 'Europe', port: 'Rotterdam, Netherlands', days: '22 to 28 days', goods: 'Shrimp, spices, textiles' },
    americas: { name: 'Americas', port: 'New York, USA', days: '30 to 38 days', goods: 'Shrimp, granite' },
  };
  const globe = $('[data-view="globe"]'), rc = $('#route-card');
  $$('.chips button').forEach((b) => b.addEventListener('click', () => {
    const r = globe.dataset.route === b.dataset.route ? '' : b.dataset.route;
    globe.dataset.route = r;
    $$('.chips button').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.route === r)));
    for (const [k, v] of Object.entries(ROUTES[r])) { const el = $(`[data-f="${k}"]`, rc); if (el) el.textContent = v; }
    changed();
  }));

  // container load calculator
  const BOX = {
    '20': { name: '20 ft', cbm: 33.2, kg: 28200 },
    '40': { name: '40 ft', cbm: 67.7, kg: 26700 },
    hc: { name: '40 ft high cube', cbm: 76.3, kg: 26500 },
    reefer: { name: '40 ft reefer', cbm: 67.7, kg: 29000 },
  };
  const USE = 0.85; // cartons never fill every corner
  const calc = $('#calc'), boxView = $('[data-view="box"]');
  const num = (n, d = 0) => n.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
  function run() {
    const f = Object.fromEntries([...new FormData(calc)].map(([k, v]) => [k, Math.max(0, +v || 0)]));
    const b = BOX[boxView.dataset.box] || BOX['40'];
    const cbm = f.l * f.w * f.h / 1e6 * f.n;
    const kg = f.kg * f.n;
    const room = b.cbm * USE;
    const byVol = cbm / room, byKg = kg / b.kg;
    const need = Math.max(1, Math.ceil(Math.max(byVol, byKg) - 1e-9));
    const pct = byVol * 100;
    $('#c-cbm').textContent = `${num(cbm, 1)} m³`;
    $('#c-pct').textContent = `${num(Math.min(pct, 999))}%`;
    $('#c-kg').textContent = `${num(kg)} kg`;
    let note;
    if (!cbm) note = 'Enter a carton size and a count.';
    else if (need > 1) note = byKg > byVol ? `Too heavy for one ${b.name} box. You need about ${need}, going by weight.` : `This needs about ${need} × ${b.name} containers.`;
    else if (boxView.dataset.box !== '20' && cbm <= BOX['20'].cbm * USE && kg <= BOX['20'].kg) note = `Fits in one ${b.name} box. A 20 ft would do it too, for less freight.`;
    else if (pct > 92) note = `Just fits in one ${b.name} box. Leave a few cartons out to be safe.`;
    else note = `Fits in one ${b.name} box with room to spare.`;
    $('#c-note').textContent = note;
    // the 3D box shows the last container's share
    const last = need > 1 ? (byVol - (need - 1)) : byVol;
    boxView.dataset.fill = String(Math.round(MathMin(1, Math.max(0, need > 1 && last <= 0 ? 1 : last)) * 100));
    changed();
  }
  const MathMin = Math.min;
  calc.addEventListener('input', run);
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    boxView.dataset.box = b.dataset.box;
    $$('.tabs button').forEach((c) => c.setAttribute('aria-selected', String(c === b)));
    run();
  }));
  run();

  // enquiry form (demo)
  const form = $('#enq-form'), msg = $('#enq-msg'), crate = $('[data-view="crate"]');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    for (const el of [form.elements.name, form.elements.phone, form.elements.qty]) {
      const bad = !el.value.trim() || (el === form.elements.phone && el.value.replace(/\D/g, '').length < 10);
      el.classList.toggle('bad', bad);
      if (bad) ok = false;
    }
    if (!ok) { msg.classList.remove('ok'); msg.textContent = 'Please fill in your name, a phone number with at least 10 digits and a quantity.'; return; }
    msg.classList.add('ok');
    msg.textContent = `Thank you, ${form.elements.name.value.trim().split(' ')[0]}. Your enquiry for ${form.elements.product.value.toLowerCase()} is noted. (Demo only, nothing was sent.)`;
    crate.dataset.done = '0';
    changed();
    requestAnimationFrame(() => { crate.dataset.done = '1'; changed(); });
  });
})();
