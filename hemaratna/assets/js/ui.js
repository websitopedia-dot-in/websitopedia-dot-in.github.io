/* Hemaratna Gold & Diamonds: page helpers that work with or without 3D. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inr = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };
  var send = function (name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); };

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

  /* Metal picker for the hero ring */
  var hero = document.querySelector('[data-view="hero"]');
  var metalBtns = document.querySelectorAll('[data-metal]:not([data-view])');
  metalBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      metalBtns.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      hero.dataset.metal = b.dataset.metal;
      send('metalchange', b.dataset.metal);
    });
  });

  /* The 4 Cs */
  var dia = document.querySelector('[data-view="diamond"]');
  var MM = { '0.5': 5.1, '1': 6.4, '1.5': 7.4, '2': 8.1 };
  var COLOR = [
    'Colourless (D to F): the rarest colour grade, icy white in any light.',
    'Near colourless (G to J): a trace of warmth you will hardly see once the stone is set. Good value.',
    'Faint yellow (K to M): a soft warm tint that suits yellow gold. The lowest price for the size.',
  ];
  var CLARITY = [
    'Internally flawless (IF): nothing inside, even under a 10x loupe.',
    'Very very slightly included (VVS): tiny marks that a trained grader can just find under a loupe.',
    'Very slightly included (VS): small marks under a loupe, none you can see with your eye.',
    'Slightly included (SI): marks a grader sees easily under a loupe, and sometimes with the eye.',
  ];
  var CUT = [
    'Excellent cut: light comes back up through the top as bright sparkle.',
    'Very good cut: nearly as bright, at a lower price.',
    'Good cut: some light leaks out of the sides, so the stone looks a little less lively.',
  ];
  var sum = document.getElementById('c-sum'), ctext = document.getElementById('c-text');
  function cText() {
    var d = dia.dataset;
    var ct = Number(d.carat);
    sum.innerHTML = '<b>' + ct.toFixed(1) + ' carat</b>, about ' + MM[d.carat] + ' mm across';
    ctext.textContent = COLOR[d.color] + ' ' + CLARITY[d.clarity] + ' ' + CUT[d.cut];
  }
  document.querySelectorAll('.c-row button').forEach(function (b) {
    b.addEventListener('click', function () {
      var key = b.dataset.c;
      b.parentNode.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      dia.dataset[key] = b.dataset.v;
      cText();
      send('diamondchange', key);
    });
  });

  /* Price estimator */
  var rates = {};
  document.querySelectorAll('[data-rate]').forEach(function (td) { rates[td.dataset.rate] = Number(td.textContent.replace(/[^\d]/g, '')); });
  var est = document.getElementById('est');
  var mkOut = document.getElementById('e-mk-out');
  function estimate() {
    var wt = Math.max(0, Number(est.wt.value) || 0);
    var k = est.k.value;
    var mk = k === '24' ? Math.min(Number(est.mk.value), 25) : Number(est.mk.value);
    var gold = wt * rates[k];
    var making = gold * mk / 100;
    var gst = (gold + making) * 0.03;
    mkOut.textContent = mk + '%';
    document.getElementById('b-gold').textContent = inr(gold);
    document.getElementById('b-mk').textContent = inr(making);
    document.getElementById('b-gst').textContent = inr(gst);
    document.getElementById('b-tot').textContent = inr(gold + making + gst);
  }
  est.addEventListener('input', estimate);
  est.addEventListener('submit', function (e) { e.preventDefault(); });
  estimate();

  /* Craft steps */
  var STEPS = [
    ['Design', 'We sketch the ring with you, then model it on the computer so you can see it from every side before any gold is used.'],
    ['Cast', 'The design is printed in wax, set in a mould and replaced with molten gold. The ring comes out rough and dull.'],
    ['Set', 'Our setter seats the diamond and bends each claw over its edge by hand, under a microscope.'],
    ['Polish', 'The ring is filed, polished to a mirror shine, checked, hallmarked and cleaned, ready for you.'],
  ];
  var craft = document.querySelector('[data-view="craft"]');
  var list = document.getElementById('steps');
  var title = document.getElementById('step-title'), text = document.getElementById('step-text');
  var stepBtns = list.querySelectorAll('button');
  var current = 0, touched = false, timer = 0, inView = false;
  function setStep(i) {
    current = i;
    stepBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.step) === i)); });
    title.textContent = STEPS[i][0];
    text.textContent = STEPS[i][1];
    craft.dataset.step = String(i);
    send('stepchange', i);
  }
  stepBtns.forEach(function (b) {
    b.addEventListener('click', function () { touched = true; stop(); setStep(Number(b.dataset.step)); });
  });
  function stop() { clearInterval(timer); timer = 0; }
  function play() {
    if (reduce || touched || timer || !inView) return;
    timer = setInterval(function () { setStep((current + 1) % STEPS.length); }, 4000);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) play(); else stop();
    }, { threshold: 0.35 }).observe(document.getElementById('craft'));
  }

  /* Savings plan */
  var sAmt = document.getElementById('s-amt'), sBars = document.getElementById('s-bars');
  for (var i = 0; i < 12; i++) { var bar = document.createElement('i'); if (i === 11) bar.className = 'bonus'; sBars.appendChild(bar); }
  var barEls = sBars.querySelectorAll('i');
  function savings() {
    var a = Number(sAmt.value);
    document.getElementById('s-out').textContent = inr(a);
    document.getElementById('s-paid').textContent = inr(a * 11);
    document.getElementById('s-bonus').textContent = inr(a);
    document.getElementById('s-tot').textContent = inr(a * 12);
    var base = 0.35 + 0.65 * (a - 2000) / 48000;
    barEls.forEach(function (b, j) { b.style.height = Math.max(4, Math.round(base * (j + 1) / 12 * 104)) + 'px'; });
  }
  sAmt.addEventListener('input', savings);
  savings();

  /* Visit form (demo only) */
  var form = document.getElementById('form');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.name.value.trim(), phone = form.phone.value.trim();
    if (!name || !phone) {
      msg.className = 'form-msg err';
      msg.textContent = 'Please fill your name and mobile number.';
      (!name ? form.name : form.phone).focus();
      return;
    }
    msg.className = 'form-msg ok';
    msg.textContent = 'Thank you, ' + name + '. This is a sample site, so nothing was sent. On the live site this would reach the Hemaratna showroom.';
    form.reset();
  });
})();
