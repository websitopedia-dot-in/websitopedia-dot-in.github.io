/* Anajika Millets & Maize: small page helpers that work with or without 3D. */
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
