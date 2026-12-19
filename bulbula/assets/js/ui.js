/* Bulbula Fizz: page helpers that work with or without 3D. */
(function () {
  var FL = {
    cola: { name: 'Classic Cola', tag: 'Best seller', c: '#d7263d', a: '#ffd166', l: '#5a2010',
      note: 'Dark and sweet, with caramel and a little spice. The one every shop asks for first.',
      packs: ['250 ml can', '300 ml glass', '600 ml', '1.25 L', '2 L'] },
    nimbu: { name: 'Nimbu Lemon-Lime', tag: 'Summer favourite', c: '#5fb83a', a: '#f4ff9a', l: '#dff2a0',
      note: 'Sharp lemon and lime with a clean, cool finish. Moves fast from April to June.',
      packs: ['250 ml can', '300 ml glass', '600 ml', '1.25 L', '2 L'] },
    orange: { name: 'Orange Burst', tag: 'Kids love it', c: '#ff6b00', a: '#fff0a8', l: '#ff8a1f',
      note: 'Bright orange flavour, sweet and tangy, with a big fizz.',
      packs: ['250 ml can', '600 ml', '1.25 L', '2 L'] },
    jeera: { name: 'Masala Jeera Soda', tag: 'Desi pick', c: '#7a4bb0', a: '#ffcf56', l: '#a87b3d',
      note: 'Roasted jeera, black salt and a pinch of masala. Goes well with a meal.',
      packs: ['250 ml can', '300 ml glass', '600 ml'] },
    kalakhatta: { name: 'Kala Khatta', tag: 'Desi pick', c: '#8e2a8c', a: '#ff5ca8', l: '#4a0f3d',
      note: 'Jamun-style sweet and sour with black salt, like the gola stall favourite.',
      packs: ['250 ml can', '300 ml glass', '600 ml'] },
    mango: { name: 'Mango Fizz', tag: 'New', c: '#f5a400', a: '#2bb673', l: '#ffc21a',
      note: 'Mango-flavoured, sunny and sweet, with gentle bubbles.',
      packs: ['250 ml can', '600 ml', '1.25 L'] },
    lychee: { name: 'Lychee Pop', tag: 'Cafe pick', c: '#ff5c93', a: '#ffffff', l: '#fde7ef',
      note: 'Light, floral lychee flavour with soft bubbles. Popular at cafes and parties.',
      packs: ['250 ml can', '600 ml'] },
    soda: { name: 'Club Soda', tag: 'Mixer', c: '#1f9be0', a: '#ffffff', l: '#e8f6ff',
      note: 'Plain sparkling water for nimbu soda, shikanji and mocktails.',
      packs: ['250 ml can', '300 ml glass', '600 ml', '1.25 L'] },
  };
  var MRP = { '300 ml glass': 20, '250 ml can': 40, '600 ml': 40, '1.25 L': 70, '2 L': 95 };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;

  /* Menu */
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

  /* Hero: the flavour changes every few seconds. The 3D scene listens for
     'heroflavour'; the page colours follow through CSS variables. */
  var order = ['cola', 'orange', 'nimbu', 'kalakhatta', 'mango', 'jeera', 'lychee', 'soda'];
  var hi = 0;
  var nowName = document.getElementById('now-name');
  function setHero(id) {
    var f = FL[id];
    root.style.setProperty('--fl', f.c);
    root.style.setProperty('--fa', f.a);
    nowName.textContent = f.name;
    document.dispatchEvent(new CustomEvent('heroflavour', { detail: id }));
  }
  if (!reduce) {
    setInterval(function () {
      if (document.hidden) return;
      hi = (hi + 1) % order.length;
      setHero(order[hi]);
    }, 4800);
  }

  /* Flavour bar */
  var slot = document.querySelector('[data-view="bar"]');
  var chips = document.getElementById('fl-chips');
  var add = document.getElementById('sp-add');
  var listLine = document.getElementById('list-line');
  var navCount = document.getElementById('nav-count');
  var boxes = document.querySelectorAll('#f-flavours input');
  var picked = [];
  var current = 'cola';

  function show(id) {
    var f = FL[id];
    current = id;
    chips.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
    document.getElementById('sp-name').textContent = f.name;
    document.getElementById('sp-tag').textContent = f.tag;
    document.getElementById('sp-note').textContent = f.note;
    document.getElementById('sp-packs').textContent = f.packs.join(', ');
    var low = Math.min.apply(null, f.packs.map(function (p) { return MRP[p]; }));
    document.getElementById('sp-mrp').textContent = 'from ₹' + low;
    var spec = document.getElementById('spec');
    spec.style.setProperty('--sc', f.c);
    slot.style.setProperty('--bc', f.c);
    slot.setAttribute('data-flavour', id);
    // Flat drawing, for browsers without 3D.
    var liq = document.getElementById('bar-svg-liquid');
    if (liq) {
      liq.setAttribute('fill', f.l);
      document.getElementById('bar-svg-label').setAttribute('fill', f.c);
      document.getElementById('bar-svg-can').setAttribute('fill', f.c);
    }
    syncAdd();
    document.dispatchEvent(new CustomEvent('flavourchange'));
  }
  function syncAdd() {
    var on = picked.indexOf(current) > -1;
    add.setAttribute('aria-pressed', String(on));
    add.textContent = on ? 'On your order list ✓' : 'Add to my order list';
  }
  function syncList() {
    chips.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', picked.indexOf(b.dataset.id) > -1); });
    boxes.forEach(function (x) { x.checked = picked.indexOf(x.value) > -1; });
    navCount.hidden = picked.length === 0;
    navCount.textContent = String(picked.length);
    if (!picked.length) { listLine.textContent = 'Your order list is empty. Add a flavour to start it.'; return; }
    listLine.innerHTML = '';
    listLine.appendChild(document.createTextNode('Your order list: ' + picked.map(function (id) { return FL[id].name; }).join(', ') + '. '));
    var a = document.createElement('a');
    a.href = '#contact';
    a.textContent = 'Send it as an enquiry';
    listLine.appendChild(a);
    syncAdd();
  }
  function toggle(id, on) {
    var i = picked.indexOf(id);
    if (on && i < 0) picked.push(id);
    if (!on && i > -1) picked.splice(i, 1);
    syncList();
    syncAdd();
  }

  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) show(b.dataset.id);
  });
  add.addEventListener('click', function () { toggle(current, picked.indexOf(current) < 0); });
  boxes.forEach(function (x) { x.addEventListener('change', function () { toggle(x.value, x.checked); }); });

  document.getElementById('cans').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    show(b.dataset.id);
    document.getElementById('flavours').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  /* Demo form: there is no form service connected yet. */
  var form = document.getElementById('enquiry');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { msg.textContent = 'Please fill in your name, a phone number or email, and a message.'; return; }
    msg.textContent = 'Thank you. This is a demo form, so nothing was sent. It can be connected to a form service when the site goes live.';
    form.reset();
    picked = [];
    syncList();
  });
})();
