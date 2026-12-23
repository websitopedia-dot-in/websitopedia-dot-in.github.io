/* Mrudika Estates (sample): menu, layout modes, plot picker, lease tabs,
   cost estimate and the demo site visit form. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inr = (n) => '\u20b9' + Math.round(n).toLocaleString('en-IN');
  const lakh = (n) => n >= 1e7 ? `about \u20b9${(n / 1e7).toFixed(2)} crore` : `about \u20b9${(n / 1e5).toFixed(1)} lakh`;

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn?.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  $$('#menu a').forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  // layout modes in the hero (they move on by themselves until someone taps)
  const MODES = {
    plots: '<b>Plots.</b> 48 plots inside a compound wall, with 33 ft and 40 ft roads. The open ones glow green; the flags mark plots you can still pick.',
    homes: '<b>Homes.</b> Build your own house, or ask us to build it for you to an approved plan. Some families have already moved in.',
    lease: '<b>Lease spaces.</b> On the road front: a warehouse with a loading bay, a row of showrooms and an office block with parking.',
    park: '<b>Park at dusk.</b> A walking track, a fountain, a play area and a clubhouse, with street lights along every road.',
  };
  const order = Object.keys(MODES);
  const hero = $('.hero'), heroView = $('[data-view="layout"]'), modeText = $('#mode-text');
  const modeBtns = $$('.mode-btns button');
  let auto = !reduce, timer = 0, mode = 'plots';
  function setMode(m) {
    mode = m;
    hero.dataset.mode = m; heroView.dataset.mode = m;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    modeText.innerHTML = MODES[m];
    changed();
  }
  function next() {
    timer = setTimeout(() => {
      if (!auto) return;
      if (!document.hidden) setMode(order[(order.indexOf(mode) + 1) % order.length]);
      next();
    }, 5200);
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); setMode(b.dataset.mode); }));
  if (auto) next();

  // plots (sizes in feet: frontage x depth; same order on both sides of the road)
  const SIZES = [[45, 60], [40, 60], [36, 50], [40, 50], [30, 50], [45, 50]];
  const SOLD = new Set([3, 8, 11]);
  const RATE = { east: 16500, west: 15000, corner: 1500 };
  function plot(n) {
    const i = (n - 1) % 6, west = n > 6, corner = i === 0;
    const [fw, fd] = SIZES[i];
    const sy = Math.round(fw * fd / 9);
    const rate = (west ? RATE.west : RATE.east) + (corner ? RATE.corner : 0);
    const dir = west ? 'West' : 'East';
    return { n, fw, fd, sy, rate, sold: SOLD.has(n), face: corner ? `${dir} and North (corner)` : dir, west, corner };
  }
  const plotsSec = $('#plots'), plotsView = $('[data-view="plots"]'), pc = $('#plot-card');
  const plotBtns = $$('.plot-grid button'), faceBtns = $$('.chips button');
  plotBtns.forEach((b) => {
    const p = plot(+b.dataset.plot);
    if (p.sold) b.classList.add('sold');
    b.setAttribute('aria-label', `Plot ${p.n}, ${p.sy} square yards, faces ${p.face}${p.sold ? ', sold' : ''}`);
  });
  function setPlot(n) {
    const p = plot(n);
    plotsView.dataset.plot = String(n);
    plotBtns.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.plot === n)));
    pc.querySelector('[data-f="name"]').textContent = `Plot ${n}`;
    const st = pc.querySelector('[data-f="status"]');
    st.textContent = p.sold ? 'Sold' : 'Open'; st.classList.toggle('sold', p.sold);
    pc.querySelector('[data-f="size"]').textContent = `${p.sy} sq yd`;
    pc.querySelector('[data-f="dims"]').textContent = `${p.fw} ft \u00d7 ${p.fd} ft`;
    pc.querySelector('[data-f="face"]').textContent = p.face;
    pc.querySelector('[data-f="price"]').textContent = p.sold ? 'Sold' : `${lakh(p.sy * p.rate)}`;
    changed();
  }
  plotBtns.forEach((b) => b.addEventListener('click', () => setPlot(+b.dataset.plot)));
  faceBtns.forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.face;
    plotsSec.dataset.face = f; plotsView.dataset.face = f;
    faceBtns.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    plotBtns.forEach((pb) => {
      const p = plot(+pb.dataset.plot);
      const ok = f === 'all' || (f === 'corner' ? p.corner : (f === 'east' ? !p.west : p.west));
      pb.classList.toggle('dim', !ok);
    });
    const cur = plot(+plotsView.dataset.plot);
    const curOk = f === 'all' || (f === 'corner' ? cur.corner : (f === 'east' ? !cur.west : cur.west));
    if (!curOk) {
      const first = plotBtns.map((pb) => plot(+pb.dataset.plot)).sort((a, z) => a.n - z.n)
        .find((p) => !p.sold && (f === 'corner' ? p.corner : (f === 'east' ? !p.west : p.west)));
      if (first) { setPlot(first.n); return; }
    }
    changed();
  }));
  setPlot(4);

  // lease spaces
  const SPACES = {
    warehouse: { name: 'Warehouse A', text: 'A steel shed with a tall clear height, a wide rolling shutter, pallet racks and a loading bay that a lorry can back up to.', area: 10000, rate: 22, term: '3 years, renewable', has: ['Lorry access', 'Three-phase power', 'Security at the gate'] },
    showroom: { name: 'Showroom 2', text: 'A ground floor shop on the main road with a full glass front, a sign board above and parking in front for your customers.', area: 2400, rate: 55, term: '3 years, renewable', has: ['Glass front', 'Sign board space', 'Customer parking'] },
    office: { name: 'Office floor', text: 'A bright first floor with a meeting room, space for about 30 desks, air conditioning and its own entrance from the road.', area: 3000, rate: 38, term: '3 years, renewable', has: ['Air conditioning', 'Power backup', 'Car and bike parking'] },
  };
  const leaseView = $('[data-view="lease"]'), sc = $('#space-card');
  const spaceTabs = $$('[data-space][role="tab"]');
  spaceTabs.forEach((b) => b.addEventListener('click', () => {
    const s = SPACES[b.dataset.space];
    leaseView.dataset.space = b.dataset.space;
    spaceTabs.forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    sc.querySelector('[data-f="name"]').textContent = s.name;
    sc.querySelector('[data-f="text"]').textContent = s.text;
    sc.querySelector('[data-f="area"]').textContent = `${s.area.toLocaleString('en-IN')} sq ft`;
    sc.querySelector('[data-f="rent"]').textContent = `${inr(s.area * s.rate)} a month`;
    sc.querySelector('[data-f="term"]').textContent = s.term;
    sc.querySelector('[data-f="has"]').innerHTML = s.has.map((h) => `<li>${h}</li>`).join('');
    changed();
  }));

  // cost estimate
  const calc = $('#calc'), out = $('#calc-out');
  function estimate() {
    const buy = calc.kind.value === 'buy';
    $('.calc-buy').hidden = !buy; $('.calc-lease').hidden = buy;
    if (buy) {
      const size = +calc.size.value, rate = +calc.face.value;
      $('#o-size').textContent = `${size} sq yd`;
      out.innerHTML = `${size} sq yd &times; ${inr(rate)} a sq yd<b>${lakh(size * rate)}</b><small>Sample plot value, before registration and stamp duty.</small>`;
    } else {
      const area = +calc.area.value, rate = +calc.space.value;
      $('#o-area').textContent = `${area.toLocaleString('en-IN')} sq ft`;
      out.innerHTML = `${area.toLocaleString('en-IN')} sq ft &times; ${inr(rate)} a sq ft<b>${inr(area * rate)} a month</b><small>Sample rent, before GST, maintenance and deposit.</small>`;
    }
  }
  calc.addEventListener('input', estimate); calc.addEventListener('change', estimate);
  estimate();

  // demo site visit form
  const form = $('#visit-form'), msg = $('#form-msg'), peg = $('[data-view="peg"]');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  form.day.min = iso(new Date(today.getTime() + 864e5));
  form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let bad = null;
    for (const f of [form.day, form.name, form.phone]) {
      const ok = f.value.trim() !== '' && (f !== form.phone || f.value.replace(/\D/g, '').length >= 10);
      if (!ok) { f.setAttribute('aria-invalid', 'true'); bad ||= f; } else f.removeAttribute('aria-invalid');
    }
    if (bad) { msg.className = 'form-msg err'; msg.textContent = 'Please pick a day and fill in your name and a 10-digit phone number.'; bad.focus(); return; }
    msg.className = 'form-msg ok';
    msg.textContent = `Thank you, ${form.name.value.trim().split(' ')[0]}. This is a demo, so nothing was sent; on the real site our team would call you to confirm.`;
    peg.dataset.done = '0'; changed();
    requestAnimationFrame(() => { peg.dataset.done = '1'; changed(); });
  });
})();
