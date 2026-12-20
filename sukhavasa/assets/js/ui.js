/* Sukhavasa Hotel & Banquets: page helpers that work with or without 3D. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inr = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };
  var send = function (name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); };
  var $ = function (s) { return document.querySelector(s); };

  /* Menu */
  var nav = document.getElementById('nav');
  var btn = nav.querySelector('.menu-btn');
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  nav.querySelectorAll('#menu a').forEach(function (a) {
    a.addEventListener('click', function () { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); });
  });
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 10); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Day, sunset, night. Moves on by itself until someone picks one. */
  var heroSec = $('.hero'), heroView = $('[data-view="hero"]');
  var timeBtns = document.querySelectorAll('.time button');
  function setTime(t) {
    heroSec.dataset.time = t; heroView.dataset.time = t;
    timeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.time === String(t))); });
    send('timechange', t);
  }
  var auto = !reduce, autoT = 0;
  timeBtns.forEach(function (b) {
    b.addEventListener('click', function () { auto = false; clearInterval(autoT); setTime(b.dataset.time); });
  });
  if (auto) {
    var heroOn = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; }).observe(heroSec);
    autoT = setInterval(function () {
      if (!auto || !heroOn || document.hidden) return;
      setTime((Number(heroSec.dataset.time) + 1) % 3);
    }, 6500);
  }

  /* Rooms */
  var ROOMS = {
    deluxe: { name: 'Deluxe room', text: 'A calm room facing the garden, with a king bed, a work desk and a reading chair. Good for couples and business trips.', size: '28 m²', guests: '2 adults', bed: 'King', price: 4200, cap: 2, perks: ['Breakfast included', 'Garden view', 'Work desk', 'Free cancellation up to 48 hours'] },
    premier: { name: 'Premier lake view', text: 'A bigger room with balcony doors onto the lake, a king bed and a sofa corner for tea at sunset.', size: '36 m²', guests: '2 adults and 1 child', bed: 'King', price: 5600, cap: 3, perks: ['Breakfast included', 'Lake-view balcony', 'Sofa corner', 'Evening snacks'] },
    suite: { name: 'Family suite', text: 'Two queen beds, a sitting area with a sofa and a balcony over the lake. Room for the whole family.', size: '48 m²', guests: '4 guests', bed: '2 queen', price: 7900, cap: 4, perks: ['Breakfast for four', 'Lake-view balcony', 'Sitting area', 'Kids stay free under 6'] },
  };
  var roomView = $('[data-view="room"]');
  var tabs = document.querySelectorAll('.tabs button');
  function showRoom(k) {
    var r = ROOMS[k];
    roomView.dataset.room = k;
    tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.room === k)); });
    $('#r-name').textContent = r.name; $('#r-text').textContent = r.text;
    $('#r-size').textContent = r.size; $('#r-guests').textContent = r.guests;
    $('#r-bed').textContent = r.bed; $('#r-price').textContent = inr(r.price) + ' a night';
    $('#r-perks').innerHTML = r.perks.map(function (p) { return '<li>' + p + '</li>'; }).join('');
    send('roomchange', k);
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showRoom(b.dataset.room); }); });

  /* Banquet hall seating */
  var LAYOUT = {
    banquet: 'Round tables of eight for wedding dinners, receptions and award nights, with a stage for the couple or the speakers.',
    theatre: 'Rows of chairs facing the stage, with an aisle down the middle. Best for launches, talks and big meetings.',
    classroom: 'Long tables with chairs on one side, so everyone can write and use a laptop. Best for training and workshops.',
    cocktail: 'Tall tables and a few chairs along the walls, so guests can mingle. Best for sangeet nights and parties.',
  };
  var hall = $('[data-view="hall"]');
  var layoutBtns = document.querySelectorAll('.layouts button');
  layoutBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      hall.dataset.layout = b.dataset.layout;
      layoutBtns.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      $('#l-text').textContent = LAYOUT[b.dataset.layout];
      send('layoutchange', b.dataset.layout);
    });
  });

  /* Dates: today and later only */
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var addDays = function (d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; };
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var fIn = $('#f-in'), fOut = $('#f-out'), fRoom = $('#f-room'), fGuests = $('#f-guests');
  var bIn = $('#b-in'), bOut = $('#b-out'), bRoom = $('#b-room'), bGuests = $('#b-guests');
  [fIn, bIn].forEach(function (i) { i.min = iso(today); i.value = iso(addDays(today, 7)); });
  [fOut, bOut].forEach(function (i) { i.min = iso(addDays(today, 1)); i.value = iso(addDays(today, 9)); });
  function keepOrder(a, b) {
    if (!a.value) return;
    var next = iso(addDays(new Date(a.value + 'T00:00'), 1));
    b.min = next;
    if (!b.value || b.value <= a.value) b.value = next;
  }
  bIn.addEventListener('change', function () { keepOrder(bIn, bOut); });
  fIn.addEventListener('change', function () { keepOrder(fIn, fOut); summary(); });
  [fOut, fRoom, fGuests].forEach(function (i) { i.addEventListener('change', summary); });

  /* Price summary */
  var sum = $('#sum');
  function summary() {
    var r = ROOMS[fRoom.value];
    if (!fIn.value || !fOut.value || fOut.value <= fIn.value) { sum.textContent = 'Pick your dates to see the price.'; return null; }
    var nights = Math.round((new Date(fOut.value + 'T00:00') - new Date(fIn.value + 'T00:00')) / 86400000);
    var rooms = Math.ceil(Number(fGuests.value) / r.cap);
    var total = nights * rooms * r.price;
    sum.innerHTML = nights + (nights > 1 ? ' nights' : ' night') + ' × ' + rooms + ' ' + r.name.toLowerCase() + (rooms > 1 ? 's' : '') +
      ' × ' + inr(r.price) + ' = <b>' + inr(total) + '</b><br><small>Breakfast included. Plus taxes as applicable. Sample prices.</small>';
    return { nights: nights, rooms: rooms, total: total };
  }
  summary();

  /* Booking bar copies into the form */
  $('#bar').addEventListener('submit', function (e) {
    e.preventDefault();
    fIn.value = bIn.value; fOut.min = bOut.min; fOut.value = bOut.value;
    fRoom.value = bRoom.value; fGuests.value = bGuests.value;
    summary();
    $('#book').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(function () { $('#f-name').focus({ preventScroll: true }); }, reduce ? 0 : 700);
  });
  $('#r-book').addEventListener('click', function () { fRoom.value = roomView.dataset.room; summary(); });
  document.querySelectorAll('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { fRoom.value = a.dataset.pick; summary(); }); });
  document.querySelectorAll('[data-ask="event"]').forEach(function (a) { a.addEventListener('click', function () { $('#f-event').checked = true; }); });

  /* Demo booking form */
  var form = $('#form'), msg = $('#form-msg'), bell = $('[data-view="book"]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = null;
    ['f-name', 'f-phone'].forEach(function (id) {
      var el = document.getElementById(id);
      var ok = id === 'f-phone' ? /^[+\d][\d\s-]{7,}$/.test(el.value.trim()) : el.value.trim().length > 1;
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok && !bad) bad = el;
    });
    var s = summary();
    if (!s) bad = bad || fOut;
    if (bad) { msg.className = 'form-msg err'; msg.textContent = 'Please check the highlighted details.'; bad.focus(); return; }
    bell.dataset.ring = String(Number(bell.dataset.ring || 0) + 1);
    send('bookcheck');
    msg.className = 'form-msg ok';
    msg.textContent = 'Thank you, ' + $('#f-name').value.trim().split(' ')[0] + '. This is a demo, so no booking was made. On the real site, the front desk would call you to confirm ' + s.nights + (s.nights > 1 ? ' nights' : ' night') + ' for ' + inr(s.total) + ' plus taxes.';
  });
})();
