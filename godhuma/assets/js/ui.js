/* Godhuma Wheat Growers: page helpers that work with or without 3D. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  /* Growth stages */
  var STAGES = [
    ['Sowing', 'Seed goes in about 5 cm deep with a seed drill. We book the group\'s seed drill for each village and bring treated seed to members.'],
    ['Crown roots', 'About three weeks after sowing the crown roots form, and the crop needs its first watering. Every member gets a reminder on their phone.'],
    ['Tillering', 'Each plant sends up side shoots, so one seed gives several ears. Our field team visits with advice on fertiliser and weeds.'],
    ['Ears out', 'The ears come out of the leaves. We watch the fields for rust and pests and send alerts to the village WhatsApp groups.'],
    ['Grain filling', 'The grains fill with starch and the field starts to turn gold. A light watering helps if March turns hot.'],
    ['Harvest', 'Golden and dry. The group\'s combine harvests on a shared timetable, and the grain comes to our collection centre to be weighed and bagged.'],
  ];
  var view = document.querySelector('[data-view="stage"]');
  var list = document.getElementById('stages');
  var title = document.getElementById('stage-title');
  var text = document.getElementById('stage-text');
  var buttons = list ? list.querySelectorAll('button') : [];
  var current = 0, touched = false, timer = 0, inView = false;
  function setStage(i) {
    current = i;
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.stage) === i)); });
    title.textContent = STAGES[i][0];
    text.textContent = STAGES[i][1];
    if (view) view.dataset.stage = String(i);
    document.dispatchEvent(new CustomEvent('stagechange', { detail: i }));
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () { touched = true; stop(); setStage(Number(b.dataset.stage)); });
  });
  function stop() { clearInterval(timer); timer = 0; }
  function play() {
    if (reduce || touched || timer || !inView) return;
    timer = setInterval(function () { setStage((current + 1) % STAGES.length); }, 4200);
  }
  if ('IntersectionObserver' in window && list) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) play(); else stop();
    }, { threshold: 0.35 }).observe(document.getElementById('season'));
  }

  /* Enquiry form (demo only) */
  var form = document.getElementById('form');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.name.value.trim(), phone = form.phone.value.trim(), m = form.message.value.trim();
    if (!name || !phone || !m) {
      msg.className = 'form-msg err';
      msg.textContent = 'Please fill your name, mobile number and message.';
      (!name ? form.name : !phone ? form.phone : form.message).focus();
      return;
    }
    msg.className = 'form-msg ok';
    msg.textContent = 'Thank you, ' + name + '. This is a sample site, so nothing was sent. On the live site this would reach the Godhuma office.';
    form.reset();
  });
})();
