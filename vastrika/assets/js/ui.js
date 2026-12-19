/* Vastrika Apparel: small page helpers that work with or without 3D. */
(function () {
  var nav = document.getElementById('nav');
  var btn = nav.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); }
  });
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Colour lab: the buttons set the colour and print on the 3D slot. The 3D
  // scene reads them; without 3D, the flat drawing changes colour instead.
  var lab = document.querySelector('[data-view="lab"]');
  var out = document.getElementById('lab-out');
  var flat = document.getElementById('lab-svg-tee');
  function pick(group, attr) {
    group.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      group.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      lab.setAttribute('data-' + attr, b.getAttribute('data-' + attr));
      if (attr === 'color' && flat) flat.setAttribute('fill', b.getAttribute('data-color'));
      var c = document.querySelector('#sw-colour [aria-pressed="true"]').textContent;
      var p = document.querySelector('#sw-print [aria-pressed="true"]').textContent.toLowerCase();
      out.textContent = c + ' T-shirt, ' + p;
      document.dispatchEvent(new CustomEvent('labchange'));
    });
  }
  if (lab) { pick(document.getElementById('sw-colour'), 'color'); pick(document.getElementById('sw-print'), 'print'); }

  // Demo form: there is no form service connected yet.
  var form = document.getElementById('enquiry');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { msg.textContent = 'Please fill in your name, a phone number or email, and a message.'; return; }
    msg.textContent = 'Thank you. This is a demo form, so nothing was sent. It can be connected to a form service when the site goes live.';
    form.reset();
  });
})();
