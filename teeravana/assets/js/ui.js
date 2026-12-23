/* Teeravana Beach Resort (sample): menu, resort zones, stay tabs and roof,
   meal tabs, booking total and the demo booking form. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inr = (n) => '\u20b9' + Math.round(n).toLocaleString('en-IN');

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn?.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  $$('#menu a').forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  // resort zones in the hero (they move on by themselves until someone taps)
  const ZONES = {
    beach: '<b>The beach.</b> Umbrellas and loungers are set out on the sand every morning, and the catamaran goes out when the sea is calm.',
    pool: '<b>The pool.</b> A pool between the cottages and the lawn, with loungers, towels and fresh lime soda from the bar.',
    dine: '<b>The sunset deck.</b> Dinner under string lights on the wooden deck, with the sea breeze and the day\'s catch on the grill.',
    bonfire: '<b>The bonfire.</b> On clear nights we light a fire on the lawn, with log benches, music and roasted corn for everyone.',
  };
  const order = Object.keys(ZONES);
  const hero = $('.hero'), heroView = $('[data-view="resort"]'), zoneText = $('#zone-text');
  const zoneBtns = $$('.zone-btns button');
  let auto = !reduce, timer = 0, zone = 'beach';
  function setZone(z) {
    zone = z;
    hero.dataset.zone = z; heroView.dataset.zone = z;
    zoneBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zone === z)));
    zoneText.innerHTML = ZONES[z];
    changed();
  }
  function next() {
    timer = setTimeout(() => {
      if (!auto) return;
      if (!document.hidden) setZone(order[(order.indexOf(zone) + 1) % order.length]);
      next();
    }, 5600);
  }
  zoneBtns.forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); setZone(b.dataset.zone); }));
  if (auto) next();

  // stays
  const STAYS = {
    sea: { name: 'Sea Cottage', text: 'A cosy room for two with a queen bed, a reading corner and a veranda with two cane chairs, facing the palms and the sea breeze.', sleeps: '2 adults', size: '320 sq ft + veranda', rate: 4800, cap: 2, has: ['Air conditioning', 'Rain shower', 'Breakfast included'] },
    family: { name: 'Family Villa', text: 'A wider cottage with a queen bed, a bunk bed for the children, a sofa and a wooden swing (oonjal) on the veranda.', sleeps: '2 adults + 2 children', size: '480 sq ft + veranda', rate: 7900, cap: 4, has: ['Air conditioning', 'Bunk bed', 'Swing on the veranda', 'Breakfast included'] },
    suite: { name: 'Pool Suite', text: 'Our quietest stay: a four-poster king bed, a soaking tub inside and a private plunge pool with a lounger in your own garden.', sleeps: '2 adults', size: '420 sq ft + garden', rate: 11500, cap: 2, has: ['Private plunge pool', 'Soaking tub', 'Breakfast and dinner'] },
  };
  const cottage = $('[data-view="cottage"]'), card = $('#stay-card');
  const stayTabs = $$('[data-stay][role="tab"]');
  stayTabs.forEach((b) => b.addEventListener('click', () => {
    const s = STAYS[b.dataset.stay];
    cottage.dataset.stay = b.dataset.stay;
    stayTabs.forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    card.querySelector('[data-f="name"]').textContent = s.name;
    card.querySelector('[data-f="text"]').textContent = s.text;
    card.querySelector('[data-f="sleeps"]').textContent = s.sleeps;
    card.querySelector('[data-f="size"]').textContent = s.size;
    card.querySelector('[data-f="price"]').textContent = `${inr(s.rate)} a night`;
    card.querySelector('[data-f="has"]').innerHTML = s.has.map((h) => `<li>${h}</li>`).join('');
    changed();
  }));
  const roofBtn = $('#roof-btn');
  roofBtn.addEventListener('click', () => {
    const up = cottage.dataset.roof !== '0';
    cottage.dataset.roof = up ? '0' : '1';
    roofBtn.setAttribute('aria-pressed', String(!up));
    roofBtn.textContent = up ? 'Lift the roof off' : 'Put the roof back on';
    changed();
  });

  // meals
  const MEALS = {
    andhra: { time: 'Lunch, 12:30 to 3 PM', list: ['Rice with ghee', 'Pappu (dal) and sambar', 'Rasam and curd', 'Beans poriyal', 'Gongura chutney and mango pickle', 'Papad and a sweet'] },
    seafood: { time: 'Lunch and dinner', list: ['Rice', 'Fish fry, masala-coated', 'Prawn curry', 'Rasam and curd', 'Onion and lemon', 'Pickle'] },
    tiffin: { time: 'Breakfast, 7:30 to 10:30 AM', list: ['Idli', 'Medu vada', 'Masala dosa', 'Coconut and tomato chutney', 'Sambar', 'Filter coffee'] },
  };
  const leaf = $('[data-view="leaf"]'), mc = $('#menu-card');
  const mealTabs = $$('[data-meal][role="tab"]');
  mealTabs.forEach((b) => b.addEventListener('click', () => {
    const m = MEALS[b.dataset.meal];
    leaf.dataset.meal = b.dataset.meal;
    mealTabs.forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    mc.querySelector('[data-f="time"]').textContent = m.time;
    mc.querySelector('[data-f="list"]').innerHTML = m.list.map((i) => `<li>${i}</li>`).join('');
    changed();
  }));

  // booking total and demo form
  const form = $('#book-form'), sum = $('#sum'), msg = $('#form-msg'), bottle = $('[data-view="bottle"]');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  form.in.min = iso(today); form.out.min = iso(new Date(today.getTime() + 864e5));
  function nights() {
    if (!form.in.value || !form.out.value) return 0;
    return Math.round((new Date(form.out.value) - new Date(form.in.value)) / 864e5);
  }
  function total() {
    const n = nights(), s = STAYS[form.stay.value], g = +form.guests.value;
    if (n <= 0) { sum.textContent = form.in.value && form.out.value ? 'Check-out has to be after check-in.' : 'Pick your dates to see a sample total.'; return; }
    const rooms = Math.ceil(g / s.cap);
    sum.innerHTML = `${n} night${n > 1 ? 's' : ''} &times; ${rooms} ${s.name}${rooms > 1 ? 's' : ''} at ${inr(s.rate)} = <b>${inr(n * rooms * s.rate)}</b> <small>(sample rate, before taxes)</small>`;
  }
  ['change', 'input'].forEach((ev) => form.addEventListener(ev, (e) => {
    if (e.target === form.in && form.in.value) {
      const d = new Date(form.in.value); d.setDate(d.getDate() + 1);
      form.out.min = iso(d);
      if (!form.out.value || form.out.value <= form.in.value) form.out.value = iso(d);
    }
    if (e.target.hasAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid');
    total();
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let bad = null;
    for (const f of [form.in, form.out, form.name, form.phone]) {
      const ok = f.value.trim() !== '' && (f !== form.phone || f.value.replace(/\D/g, '').length >= 10);
      if (!ok) { f.setAttribute('aria-invalid', 'true'); bad ||= f; } else f.removeAttribute('aria-invalid');
    }
    if (!bad && nights() <= 0) { form.out.setAttribute('aria-invalid', 'true'); bad = form.out; }
    if (bad) { msg.className = 'form-msg err'; msg.textContent = 'Please fill in the dates, your name and a 10-digit phone number.'; bad.focus(); return; }
    msg.className = 'form-msg ok';
    msg.textContent = `Thank you, ${form.name.value.trim().split(' ')[0]}. This is a demo, so nothing was sent; on the real site we would reply on WhatsApp.`;
    bottle.dataset.done = '0'; changed();
    requestAnimationFrame(() => { bottle.dataset.done = '1'; changed(); });
  });
})();
