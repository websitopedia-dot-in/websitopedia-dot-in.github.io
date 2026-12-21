/* Kanakriti Jewel Works: page helpers that work with or without 3D. */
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

  /* Hero metal picker. Moves on by itself until someone picks one. */
  var METAL = {
    wax: '<b>The wax tree.</b> Every ring, pendant and stud starts as a wax model, joined to a central stem so a whole batch can be cast in one pour.',
    g22: '<b>22K gold (916).</b> The same tree cast in 22 karat gold, the favourite for bridal and daily wear jewellery.',
    rose: '<b>18K rose gold (750).</b> More copper in the mix gives a warm pink colour. Strong enough for stone-set rings.',
    silver: '<b>925 sterling silver.</b> 92.5% silver for payal, toe rings, kada and gifting, finished bright or oxidised.',
    plated: '<b>Gold plated.</b> Cast in brass or silver, then coated with a layer of real gold for fashion and export lines.'
  };
  var ORDER = ['wax', 'g22', 'rose', 'silver', 'plated'];
  var hero = $('[data-view="hero"]'), metalBtns = $$('.metal-btns button'), metalText = $('#metal-text');
  function setMetal(k) {
    hero.dataset.metal = k;
    metalBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.metal === k)); });
    metalText.innerHTML = METAL[k];
    send();
  }
  var auto = !reduce, autoT = 0;
  metalBtns.forEach(function (b) {
    b.addEventListener('click', function () { auto = false; clearInterval(autoT); setMetal(b.dataset.metal); });
  });
  if (auto) {
    autoT = setInterval(function () {
      if (!auto || document.hidden) return;
      setMetal(ORDER[(ORDER.indexOf(hero.dataset.metal) + 1) % ORDER.length]);
    }, 4500);
  }

  /* Purity lab: gold, silver, copper, zinc (typical mixes). */
  var PURE = {
    '24': { mix: [99.9, 0.1, 0, 0], stamp: '999', col: '#f2b33a', t: '<b>24K gold (999).</b> 99.9% pure. Too soft for most jewellery, so it is kept for coins, bars and as our raw metal.' },
    '22': { mix: [91.6, 3.2, 5.2, 0], stamp: '916', col: '#efbf5a', t: '<b>22K gold (916).</b> 91.6% gold. The usual choice for Indian bridal and daily wear jewellery.' },
    '18': { mix: [75, 12.5, 12.5, 0], stamp: '750', col: '#efc97e', t: '<b>18K gold (750).</b> 75% gold. Harder, so it holds diamonds and gemstones safely. Comes in yellow, rose and white.' },
    '14': { mix: [58.5, 10, 31.5, 0], stamp: '585', col: '#e9cf98', t: '<b>14K gold (585).</b> 58.5% gold. Light on the pocket and tough for everyday rings and export orders.' },
    '925': { mix: [0, 92.5, 7.5, 0], stamp: '925', col: '#e5e7ea', t: '<b>Sterling silver (925).</b> 92.5% silver with copper for strength. Used for payal, toe rings and silver jewellery.' },
    'gp': { mix: [3, 0, 63, 34], stamp: 'GP', col: '#f0cc78', t: '<b>Gold plated.</b> A brass core (copper and zinc) with a thin layer of real gold on top. The gold layer is shown larger than real.' }
  };
  var pv = $('[data-view="purity"]'), pureText = $('#pure-text');
  $$('[data-pure]').forEach(function (b) {
    b.addEventListener('click', function () {
      var p = PURE[b.dataset.pure];
      pv.dataset.mix = p.mix.join(','); pv.dataset.stamp = p.stamp; pv.dataset.col = p.col;
      $$('[data-pure]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      pureText.innerHTML = p.t;
      $('#m-au').textContent = p.mix[0] + '%'; $('#m-ag').textContent = p.mix[1] + '%';
      $('#m-cu').textContent = p.mix[2] + '%'; $('#m-zn').textContent = p.mix[3] + '%';
      if (b.dataset.pure === 'gp') $('#m-au').textContent = 'thin layer';
      send();
    });
  });

  /* Stone room */
  var GEM = {
    diamond: '<b>Diamond.</b> Natural and lab-grown diamonds, matched by cut, colour and clarity, with lab certificates for larger stones.',
    ruby: '<b>Ruby.</b> Deep red stones for bridal sets, temple-style pieces and rings.',
    emerald: '<b>Emerald.</b> Green stones for necklaces and earrings, cut in ovals, drops and step cuts.',
    sapphire: '<b>Blue sapphire.</b> Rich blue stones for rings and pendants, matched in pairs for earrings.',
    pearl: '<b>Pearl.</b> Freshwater and South Sea pearls, sorted by size and shine, for drops, strings and chokers.',
    amethyst: '<b>Amethyst.</b> A purple semi-precious stone, popular for silver and fashion lines.',
    garnet: '<b>Garnet.</b> A wine-red semi-precious stone that keeps traditional designs affordable.',
    cz: '<b>CZ (American diamond).</b> Bright, low-cost stones for gold-plated and silver fashion jewellery.'
  };
  var gv = $('[data-view="gems"]'), gemText = $('#gem-text');
  $$('.chips [data-gem]').forEach(function (b) {
    b.addEventListener('click', function () {
      gv.dataset.gem = b.dataset.gem;
      $$('.chips [data-gem]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      gemText.innerHTML = GEM[b.dataset.gem];
      send();
    });
  });

  /* Order planner (sample figures only) */
  var PLAN = {
    chain: { name: 'Gold chains', moq: 50, unit: 'pieces', days: [12, 25] },
    bridal: { name: 'Bridal necklace sets', moq: 25, unit: 'sets', days: [21, 35] },
    silver: { name: 'Silver payal & toe rings', moq: 100, unit: 'pairs', days: [10, 20] },
    ring: { name: 'Gemstone rings', moq: 50, unit: 'rings', days: [14, 28] },
    plated: { name: 'Gold-plated bangles', moq: 144, unit: 'pieces', days: [10, 21] },
    ear: { name: 'Chandbali earrings', moq: 50, unit: 'pairs', days: [14, 28] }
  };
  var plR = $('#pl-range'), plQ = $('#pl-qty'), plO = $('#pl-qty-o'), out = $('#plan-out'), planText = '';
  function plan() {
    var p = PLAN[plR.value], q = +plQ.value;
    plO.textContent = q;
    var f = Math.min(1, q / 1500);
    var days = Math.round(p.days[0] + (p.days[1] - p.days[0]) * f);
    var below = q < p.moq;
    out.innerHTML = below
      ? 'Our usual minimum for ' + p.name.toLowerCase() + ' is <b>' + p.moq + ' ' + p.unit + '</b>. Smaller trial orders can be discussed.'
      : '<b>' + q + ' ' + p.unit + '</b> of ' + p.name.toLowerCase() + ': samples in about <b>7 days</b>, full order in about <b>' + days + ' days</b> after sample approval.';
    planText = p.name + ', about ' + q + ' ' + p.unit + '.';
  }
  plR.addEventListener('change', plan);
  plQ.addEventListener('input', plan);
  plan();
  $('#plan-ask').addEventListener('click', function () {
    var m = $('#e-msg');
    m.value = (m.value ? m.value + '\n' : '') + planText;
    document.getElementById('contact').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(function () { $('#e-name').focus({ preventScroll: true }); }, reduce ? 0 : 600);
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
    msg.textContent = 'Thank you, ' + name.split(' ')[0] + '. This is a demo, so nothing was sent. On the live site, the trade desk would call you back.';
    e.target.reset();
  });
})();
