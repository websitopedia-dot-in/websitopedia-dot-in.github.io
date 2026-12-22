/* Ojasa Fitness Club: page helpers that work with or without 3D. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var send = function () { document.dispatchEvent(new CustomEvent('viewchange')); };
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* Menu */
  var nav = document.getElementById('nav');
  var btn = nav.querySelector('.menu-btn');
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  $$('#menu a').forEach(function (a) {
    a.addEventListener('click', function () { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); });
  });
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 10); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Hero: load the bar. Moves on by itself until someone picks a weight. */
  var LOAD = {
    '20': '<b>Day one: the empty bar.</b> Every lifter starts here. Your coach teaches the squat, press and deadlift with just the 20 kg bar.',
    '60': '<b>Month two: 60 kg.</b> A blue 20 kg plate on each side. Good form first, then the weight goes up week by week.',
    '100': '<b>Month six: 100 kg.</b> Red 25s and yellow 15s. A strong squat is a big step for most members.',
    '140': '<b>The long game: 140 kg.</b> Two reds and a green on each side. Our strength batch trains for numbers like this.'
  };
  var ORDER = ['20', '60', '100', '140'];
  var hero = $('[data-view="hero"]'), loadBtns = $$('.load-btns button'), loadText = $('#load-text');
  function setLoad(k) {
    hero.dataset.load = k;
    loadBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.load === k)); });
    loadText.innerHTML = LOAD[k];
    send();
  }
  var auto = !reduce, autoT = 0;
  loadBtns.forEach(function (b) {
    b.addEventListener('click', function () { auto = false; clearInterval(autoT); setLoad(b.dataset.load); });
  });
  if (auto) {
    autoT = setInterval(function () {
      if (!auto || document.hidden) return;
      setLoad(ORDER[(ORDER.indexOf(hero.dataset.load) + 1) % ORDER.length]);
    }, 4500);
  }

  /* Gym floor zones */
  var ZONE = {
    cardio: '<b>Cardio.</b> Treadmills, cross trainers, rowers and bikes, each with its own screen and fan, facing the windows.',
    weights: '<b>Free weights.</b> Dumbbells from 2.5 to 50 kg, adjustable benches and a mirror wall to check your form.',
    machines: '<b>Machines.</b> Cable towers, leg press, chest press and lat pulldown. Easy to learn and safe to train alone.',
    functional: '<b>Functional.</b> A pull-up rig, plyo boxes, kettlebells, a tyre and open turf for CrossFit and HIIT.',
    studio: '<b>Studio.</b> A closed room with mats and spin bikes for yoga, aerobics, Zumba and cycling classes.'
  };
  var fv = $('[data-view="floor"]'), zoneText = $('#zone-text');
  $$('[data-zone]').forEach(function (b) {
    if (b === fv) return;
    b.addEventListener('click', function () {
      fv.dataset.zone = b.dataset.zone;
      $$('button[data-zone]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      zoneText.innerHTML = ZONE[b.dataset.zone];
      send();
    });
  });

  /* Class timetable (sample) */
  var C = {
    hiit: ['CrossFit & HIIT', '#c6f432'], cyc: ['Indoor cycling', '#35d0e0'], yoga: ['Yoga', '#1fa6a0'],
    aer: ['Aerobics & Zumba', '#ef5f8f'], str: ['Strength batch', '#16191c'], core: ['Core & mobility', '#8b9399']
  };
  var DAY = [
    [['6:00', 'hiit', 'Coach 04'], ['6:30', 'yoga', 'Coach 03'], ['7:15', 'cyc', 'Coach 04'], ['11:00', 'aer', 'Coach 03', 1], ['6:30 PM', 'str', 'Coach 01'], ['7:30 PM', 'hiit', 'Coach 04']],
    [['6:00', 'cyc', 'Coach 04'], ['6:30', 'yoga', 'Coach 03'], ['7:15', 'core', 'Coach 02'], ['11:00', 'yoga', 'Coach 03', 1], ['6:30 PM', 'aer', 'Coach 03'], ['7:30 PM', 'cyc', 'Coach 04']],
    [['6:00', 'hiit', 'Coach 04'], ['6:30', 'yoga', 'Coach 03'], ['7:15', 'str', 'Coach 01'], ['11:00', 'aer', 'Coach 03', 1], ['6:30 PM', 'str', 'Coach 01'], ['7:30 PM', 'hiit', 'Coach 04']],
    [['6:00', 'cyc', 'Coach 04'], ['6:30', 'yoga', 'Coach 03'], ['7:15', 'core', 'Coach 02'], ['11:00', 'hiit', 'Coach 02', 1], ['6:30 PM', 'aer', 'Coach 03'], ['7:30 PM', 'cyc', 'Coach 04']],
    [['6:00', 'hiit', 'Coach 04'], ['6:30', 'yoga', 'Coach 03'], ['7:15', 'cyc', 'Coach 04'], ['11:00', 'aer', 'Coach 03', 1], ['6:30 PM', 'str', 'Coach 01'], ['7:30 PM', 'hiit', 'Coach 04']],
    [['6:30', 'str', 'Coach 01'], ['7:00', 'yoga', 'Coach 03'], ['8:00', 'aer', 'Coach 03'], ['11:00', 'core', 'Coach 02', 1], ['6:00 PM', 'cyc', 'Coach 04']],
    [['7:30', 'yoga', 'Coach 03'], ['8:30', 'hiit', 'Coach 04'], ['10:00', 'core', 'Coach 02']]
  ];
  var slots = $('#slots');
  function setDay(i) {
    slots.innerHTML = DAY[i].map(function (s) {
      var c = C[s[1]];
      return '<li style="--c:' + c[1] + '"><time>' + s[0] + (s[0].indexOf('PM') < 0 && parseInt(s[0], 10) < 12 ? ' AM' : '') + '</time><b>' + c[0] + (s[3] ? '<span class="w">Women</span>' : '') + '</b><span>' + s[2] + ' · 45 to 60 min</span></li>';
    }).join('');
    $$('[data-day]').forEach(function (b) { b.setAttribute('aria-selected', String(+b.dataset.day === i)); });
  }
  $$('[data-day]').forEach(function (b) { b.addEventListener('click', function () { setDay(+b.dataset.day); }); });
  var today = (new Date().getDay() + 6) % 7;
  setDay(today);

  /* Membership plans and the 3D card */
  var PLAN = {
    month: '<b>Monthly.</b> Try us out with no long commitment. Freeze up to 5 days if you travel.',
    quarter: '<b>Quarterly.</b> Three months to build the habit, with a body check at the start and end.',
    half: '<b>Half yearly.</b> Our most picked plan. Adds 2 personal training sessions and a diet plan.',
    year: '<b>Yearly.</b> The lowest price a month, 30 days of freeze and 6 personal training sessions.'
  };
  var cv = $('[data-view="card"]'), planText = $('#plan-text'), cur = 'month';
  $$('button[data-plan]').forEach(function (b) {
    b.addEventListener('click', function () {
      cur = b.dataset.plan;
      cv.dataset.plan = cur;
      $$('button[data-plan]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      planText.innerHTML = PLAN[cur];
      send();
    });
  });
  $('#plan-ask').addEventListener('click', function () { $('#e-plan').value = cur; });

  /* Free trial form (demo only: nothing is sent) */
  var form = $('#enq'), msg = $('#enq-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#e-name').value.trim(), phone = $('#e-phone').value.replace(/\D/g, '');
    if (!name || phone.length !== 10) {
      msg.className = 'form-msg err';
      msg.textContent = !name ? 'Please add your name.' : 'Please add a 10 digit mobile number.';
      return;
    }
    msg.className = 'form-msg ok';
    msg.textContent = 'Thanks, ' + name + '. This is a demo, so nothing was sent. On the live site, the gym would call you to fix a time.';
    form.reset();
  });
})();
