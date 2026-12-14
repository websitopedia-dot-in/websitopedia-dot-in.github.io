/* Mirasa Botanics: small page helpers that work with or without 3D. */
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

  // Lip balm shades: the 3D scene listens for the "shade" event.
  var card = document.getElementById('balm-card');
  if (card) card.addEventListener('click', function (e) {
    var b = e.target.closest('[data-shade]');
    if (!b) return;
    card.querySelectorAll('[data-shade]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    card.style.setProperty('--shade', b.dataset.shade);
    document.dispatchEvent(new CustomEvent('shade', { detail: b.dataset.shade }));
  });

  // Demo form: there is no form service connected yet.
  var form = document.getElementById('enquiry');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { msg.textContent = 'Please fill in your name, a valid email and a message.'; return; }
    msg.textContent = 'Thank you. This is a demo form, so nothing was sent. It can be connected to a form service when the site goes live.';
    form.reset();
  });
})();
