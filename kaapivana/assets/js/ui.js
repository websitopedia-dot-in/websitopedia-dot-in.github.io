/* Kaapivana Coffee Works: page helpers that work with or without 3D. */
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

  /* Roast picker. Moves on by itself until someone picks one. */
  var ROAST = {
    green: '<b>Green beans.</b> Cured, graded and loaded into the drum. Grassy and hard, not ready to brew yet.',
    light: '<b>Light roast.</b> Taken out just after the first crack. Bright, fruity and light in body.',
    medium: '<b>Medium roast.</b> Caramel sweetness and a round body. The roast most of our filter coffee blends start from.',
    dark: '<b>Dark roast.</b> Into the second crack, with an oily shine. Bold and bitter-sweet, great with milk.'
  };
  var ORDER = ['green', 'light', 'medium', 'dark'];
  var hero = $('[data-view="hero"]'), roastBtns = $$('.roast-btns button'), roastText = $('#roast-text');
  function setRoast(k) {
    hero.dataset.roast = k;
    roastBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.roast === k)); });
    roastText.innerHTML = ROAST[k];
    send();
  }
  var auto = !reduce, autoT = 0;
  roastBtns.forEach(function (b) {
    b.addEventListener('click', function () { auto = false; clearInterval(autoT); setRoast(b.dataset.roast); });
  });
  if (auto) {
    autoT = setInterval(function () {
      if (!auto || document.hidden) return;
      var i = (ORDER.indexOf(hero.dataset.roast) + 1) % ORDER.length;
      setRoast(ORDER[i]);
    }, 4800);
  }

  /* Bean grades */
  var GRADE = {
    aa: '<b>Grade AA.</b> The biggest beans, held back by the largest screen. Kept for premium roasts and export.',
    a: '<b>Grade A.</b> Large, even beans and the usual choice for quality filter coffee and roasting.',
    b: '<b>Grade B.</b> Smaller beans that still roast evenly. Good value for everyday blends.',
    pb: '<b>Peaberry (PB).</b> One round bean in the cherry instead of two flat ones. Rolls evenly in the drum and roasts sweet.',
    c: '<b>Grade C.</b> Small and broken beans. Used for instant coffee and strong ground blends.'
  };
  var gradeView = $('[data-view="grade"]'), gradeText = $('#grade-text');
  $$('[data-grade]').forEach(function (b) {
    if (b === gradeView) return;
    b.addEventListener('click', function () {
      gradeView.dataset.grade = b.dataset.grade;
      $$('.chips [data-grade]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      gradeText.innerHTML = GRADE[b.dataset.grade];
      send();
    });
  });

  /* Blend lab */
  var sC = $('#s-coffee'), sA = $('#s-arabica'), blend = $('[data-view="blend"]');
  var blendText = '';
  function taste(a, r, c) {
    if (c >= 30) return '<b>Bold and thick.</b> Lots of chicory for a dark, heavy decoction. Use less powder per cup.';
    if (c >= 15 && r >= a) return '<b>Strong and full.</b> Robusta and chicory give a thick, bitter-sweet decoction that loves milk.';
    if (c >= 15) return '<b>Strong and smooth.</b> A thick decoction that stands up to milk and sugar.';
    if (r === 0) return '<b>Bright and aromatic.</b> Pure Arabica: lighter body, more aroma. Lovely black or with a little milk.';
    if (r > a) return '<b>Punchy.</b> More Robusta means more body, more crema and more caffeine.';
    return '<b>Balanced.</b> Pure coffee with no chicory, smooth with or without milk.';
  }
  function setBlend() {
    var coffee = +sC.value, share = +sA.value;
    var a = Math.round(coffee * share / 100), r = coffee - a, c = 100 - coffee;
    blend.dataset.a = a; blend.dataset.r = r; blend.dataset.c = c;
    $('#o-coffee').textContent = coffee + '%';
    $('#o-arabica').textContent = share + '%';
    $('#m-a').textContent = a + '%'; $('#m-r').textContent = r + '%'; $('#m-c').textContent = c + '%';
    $('#taste').innerHTML = taste(a, r, c);
    blendText = 'Blend: Arabica ' + a + '%, Robusta ' + r + '%, Chicory ' + c + '%';
    $$('.presets button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.preset === coffee + ',' + share)); });
    send();
  }
  sC.addEventListener('input', setBlend);
  sA.addEventListener('input', setBlend);
  $$('.presets button').forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.dataset.preset.split(',');
      sC.value = p[0]; sA.value = p[1];
      setBlend();
    });
  });
  setBlend();
  $('#blend-ask').addEventListener('click', function () {
    $('#e-type').value = 'Filter coffee and blends';
    var m = $('#e-msg');
    if (!m.value) m.value = blendText + '.';
  });

  /* Demo enquiry form: nothing is sent anywhere. */
  $('#enq').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#e-name').value.trim(), phone = $('#e-phone').value.replace(/\D/g, '');
    var msg = $('#enq-msg');
    if (!name || phone.length < 10) {
      msg.className = 'form-msg err';
      msg.textContent = 'Please add your name and a 10-digit mobile number.';
      return;
    }
    msg.className = 'form-msg ok';
    msg.textContent = 'Thank you, ' + name.split(' ')[0] + '. This is a demo, so nothing was sent. On the live site, our sales team would call you back.';
    e.target.reset();
  });
})();
