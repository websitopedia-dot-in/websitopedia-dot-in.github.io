/* Bonakhet: one crop plan for the page and the 3D scenes. Works without 3D.
   Days are counted from 1 August (0) to 31 July (364). Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement, YEAR = 365, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const START = [153, 184, 212, 243, 273, 304, 334, 0, 31, 61, 92, 122]; // Jan .. Dec
  const D = (m, d) => START[m - 1] + d - 1;
  const EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const EN_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
  const BN_L = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const bn = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const md = (day) => { const d = ((Math.round(day) % YEAR) + YEAR) % YEAR; let m = 7; for (let i = 0; i < 12; i++) if (START[i] <= d && START[i] >= START[m]) m = i; return [m, d - START[m] + 1]; };
  const dEn = (d) => { const [m, k] = md(d); return `${k} ${EN[m]}`; }, dBn = (d) => { const [m, k] = md(d); return `${bn(k)} ${BN_L[m]}`; };

  /* what the company sells. t: tonnes in a year, from: first day in the store,
     full: all in, out: sold out by. Sample quantities, sized with the district's usual yields. */
  const crops = {
    maize: { en: 'Maize', bn: 'ভুট্টা', t: 60, from: D(4, 24), full: D(5, 14), out: D(9, 30), dry: 14, c: '#e89a10' },
    wheat: { en: 'Wheat', bn: 'গম', t: 26, from: D(4, 8), full: D(4, 22), out: D(10, 20), dry: 12, c: '#c98f45' },
    mustard: { en: 'Mustard', bn: 'সর্ষে', t: 11, from: D(2, 6), full: D(2, 24), out: D(8, 10), dry: 8, c: '#7a3216' },
    lentil: { en: 'Lentil', bn: 'মুসুর', t: 4, from: D(3, 26), full: D(4, 8), out: D(9, 20), dry: 12, c: '#c9683c' },
    gram: { en: 'Black gram', bn: 'কলাই', t: 6, from: D(11, 25), full: D(12, 8), out: D(5, 10), dry: 12, c: '#2f2a28' },
    moong: { en: 'Moong', bn: 'মুগ', t: 3, from: D(6, 16), full: D(6, 28), out: D(11, 15), dry: 12, c: '#6d8f35' },
    til: { en: 'Sesame', bn: 'তিল', t: 4, from: D(6, 22), full: D(7, 6), out: D(12, 5), dry: 8, c: '#d9c08c' },
  };
  /* what stands on the land. plot 0 to 3 from left to right, a: sown, b: cut */
  const blocks = [
    [0, 'gram', D(8, 28), D(11, 18)], [0, 'wheat', D(11, 28), D(4, 1)], [0, 'moong', D(4, 6), D(6, 10)],
    [1, 'paddy', D(7, 8), D(10, 18)], [1, 'mustard', D(10, 28), D(2, 1)], [1, 'til', D(3, 7), D(6, 15)],
    [2, 'paddy', D(8, 6), D(11, 20)], [2, 'lentil', D(12, 1), D(3, 20)], [2, 'jute', D(4, 2), D(7, 28)],
    [3, 'paddy', D(7, 10), D(11, 8)], [3, 'maize', D(11, 15), D(4, 18)],
  ].map(([plot, c, a, b]) => { if (b < a) b += YEAR; const e = b + 10, [m1, k1] = md(b), [m2, k2] = md(e); return { plot, c, a, b, cutEn: m1 === m2 ? `cut ${k1} to ${k2} ${EN[m1]}` : `cut ${k1} ${EN[m1]} to ${k2} ${EN[m2]}`, cutBn: m1 === m2 ? `${bn(k1)}–${bn(k2)} ${BN_L[m1]} কাটা` : `${bn(k1)} ${BN_L[m1]} – ${bn(k2)} ${BN_L[m2]} কাটা` }; });
  const rel = (d, a) => (((d - a) % YEAR) + YEAR) % YEAR;
  const stock = (k, d) => { const c = crops[k], x = rel(d, c.from), f = rel(c.full, c.from), o = rel(c.out, c.from); return x < f ? c.t * x / f : x < o ? c.t * (1 - (x - f) / (o - f)) : 0; };
  const filling = (k, d) => rel(d, crops[k].from) < rel(crops[k].full, crops[k].from);
  // rain at Cooch Behar KVK in 2025, mm, January to December
  const mm = [0, 0, 5, 290.8, 481.2, 440.4, 357.3, 592.7, 767.5, 292.4, 83.4, 0.4];
  const months = EN.map((e, i) => ({ en: e, bn: BN[i], d: START[i], mm: mm[i] })).sort((a, b) => a.d - b.d);

  /* members are made up. w: week from 1 August. k: join, seed, weigh, pay */
  const wk = (m, d) => D(m, d) / 7;
  const members = [
    { en: 'Malati', bn: 'মালতী', land: ['0.6 ha', '০.৬ হেক্টর'], ev: [
      { w: wk(8, 14), k: 'join', en: 'Joined with 10 shares', bn: '১০টি শেয়ার নিয়ে সদস্য', sh: 1000 }, { w: wk(10, 24), k: 'seed', en: 'Took 3 kg of mustard seed', bn: '৩ কেজি সর্ষে বীজ নিলেন', due: 330 }, { w: wk(2, 8), k: 'weigh', en: 'Mustard weighed, 330 kg', bn: 'সর্ষে মাপা হল, ৩৩০ কেজি', kg: 330 }, { w: wk(2, 10), k: 'pay', en: 'Paid, less the seed', bn: 'বীজের দাম কেটে টাকা জমা', rs: 330 * 62 - 330, clear: 1 }, { w: wk(6, 24), k: 'weigh', en: 'Sesame weighed, 260 kg', bn: 'তিল মাপা হল, ২৬০ কেজি', kg: 260 }, { w: wk(6, 27), k: 'pay', en: 'Paid for sesame', bn: 'তিলের টাকা জমা', rs: 260 * 95 }] },
    { en: 'Haren', bn: 'হরেন', land: ['1.1 ha', '১.১ হেক্টর'], ev: [
      { w: wk(8, 20), k: 'join', en: 'Joined with 20 shares', bn: '২০টি শেয়ার নিয়ে সদস্য', sh: 2000 }, { w: wk(11, 12), k: 'seed', en: 'Took 20 kg of maize seed', bn: '২০ কেজি ভুট্টা বীজ নিলেন', due: 6000 }, { w: wk(12, 20), k: 'seed', en: 'Took 3 bags of fertiliser', bn: '৩ বস্তা সার নিলেন', due: 1050 }, { w: wk(4, 26), k: 'weigh', en: 'Maize weighed, 5,900 kg', bn: 'ভুট্টা মাপা হল, ৫,৯০০ কেজি', kg: 5900 }, { w: wk(4, 29), k: 'pay', en: 'Paid, less seed and fertiliser', bn: 'বীজ ও সারের দাম কেটে টাকা জমা', rs: 5900 * 22 - 7050, clear: 1 }] },
    { en: 'Sabina', bn: 'সাবিনা', land: ['0.4 ha', '০.৪ হেক্টর'], ev: [
      { w: wk(9, 2), k: 'join', en: 'Joined with 5 shares', bn: '৫টি শেয়ার নিয়ে সদস্য', sh: 500 }, { w: wk(11, 28), k: 'seed', en: 'Took 12 kg of lentil seed', bn: '১২ কেজি মুসুর বীজ নিলেন', due: 1320 }, { w: wk(3, 28), k: 'weigh', en: 'Lentil weighed, 190 kg', bn: 'মুসুর মাপা হল, ১৯০ কেজি', kg: 190 }, { w: wk(3, 31), k: 'pay', en: 'Paid, less the seed', bn: 'বীজের দাম কেটে টাকা জমা', rs: 190 * 68 - 1320, clear: 1 }] },
    { en: 'Dipak', bn: 'দীপক', land: ['0.8 ha', '০.৮ হেক্টর'], ev: [
      { w: wk(8, 12), k: 'join', en: 'Joined with 10 shares', bn: '১০টি শেয়ার নিয়ে সদস্য', sh: 1000 }, { w: wk(8, 26), k: 'seed', en: 'Took 16 kg of black gram seed', bn: '১৬ কেজি কলাই বীজ নিলেন', due: 1760 }, { w: wk(11, 26), k: 'weigh', en: 'Black gram weighed, 590 kg', bn: 'কলাই মাপা হল, ৫৯০ কেজি', kg: 590 }, { w: wk(11, 29), k: 'pay', en: 'Paid, less the seed', bn: 'বীজের দাম কেটে টাকা জমা', rs: 590 * 76 - 1760, clear: 1 }, { w: wk(4, 10), k: 'weigh', en: 'Wheat weighed, 1,700 kg', bn: 'গম মাপা হল, ১,৭০০ কেজি', kg: 1700 }, { w: wk(4, 13), k: 'pay', en: 'Paid for wheat', bn: 'গমের টাকা জমা', rs: 1700 * 25 }] },
  ];
  window.BONA = { crops, blocks, stock, filling, months, members };
  const tell = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const two = (e, b) => `<span lang="en">${e}</span><span lang="bn">${b}</span>`;
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  /* language: both, English or Bengali */
  const setL = (l) => { html.dataset.l = l; $$('.langs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === l)); dispatchEvent(new Event('resize')); tell(); };
  $$('.langs button').forEach((b) => b.addEventListener('click', () => setL(b.dataset.l)));
  const mb = $('.menu-btn'), menu = $('#menu'); mb.addEventListener('click', () => { const o = menu.classList.toggle('open'); mb.setAttribute('aria-expanded', o); }); menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.classList.remove('open'); mb.setAttribute('aria-expanded', false); } });

  /* On phones the pictures stay pinned under the menu (.stage in site.css), so
     a choice and what it changes are always on screen together. The member
     buttons and the enquiry answer move next to the controls that change them. */
  const small = matchMedia('(max-width:940px), (max-width:1000px) and (max-height:520px)');
  const settle = () => { const w = $('#who'), v = $('#verdict'); if (small.matches) { $('.members .slide').before(w); $('#q-week').closest('label').after(v); } else { $('.mem-head').append(w); $('.reply').prepend(v); } };
  settle(); small.addEventListener?.('change', settle);

  /* ---------- the year ---------- */
  const NAME = { paddy: ['Paddy', 'ধান'], jute: ['Jute', 'পাট'] };
  const nm = (c) => crops[c] ? [crops[c].en, crops[c].bn] : NAME[c];
  const FLOWER = { mustard: [0.5, 0.81], til: [0.48, 0.74], gram: [0.5, 0.7], moong: [0.5, 0.7], lentil: [0.52, 0.74], maize: [0.58, 0.72], wheat: [0.62, 0.72], paddy: [0.64, 0.74] };
  function state(plot, d) {
    for (const b of blocks) {
      if (b.plot !== plot) continue; const x = rel(d, b.a), L = b.b - b.a, [e, n] = nm(b.c); if (x > L + 10) continue; const f = FLOWER[b.c], t = x / L, w = Math.floor(x / 7);
      if (x > L) return [e, n, 'being cut now', 'এখন কাটা চলছে', b.c];
      if (x < 8) return [e, n, 'just sown', 'সবে বোনা হল', b.c];
      if (f && t > f[0] && t < f[1]) return b.c === 'wheat' || b.c === 'paddy' ? [e, n, 'ears are coming out', 'শিষ বেরোচ্ছে', b.c] : [e, n, 'in flower', 'ফুলে ভরা', b.c];
      if (f && t >= f[1]) return [e, n, `ripening, cut from ${dEn(b.b)}`, `পাকছে, কাটা শুরু ${dBn(b.b)}`, b.c];
      return [e, n, `${w} week${w > 1 ? 's' : ''} old`, `বয়স ${bn(w)} সপ্তাহ`, b.c];
    }
    return ['Resting', 'বিশ্রাম', 'the bare mat', 'খালি জমি', ''];
  }
  const now = new Date(Date.now() + 5.5 * 36e5), today = D(now.getUTCMonth() + 1, Math.min(now.getUTCDate(), 28 + (now.getUTCMonth() !== 1) * 3));
  const hero = $('.hero'), field = $('[data-view=year]'), rail = $('#rail'), knob = $('#knob'), plots = $('#plots'), play = $('#walk'), above = $('#above');
  let pos = today, aim = today, raf = 0, walking = false, last = 0, sh = '';
  // the rail starts today at the bottom; up is later
  const share = () => clamp((pos - today) / 364, 0, 1);
  function paint() {
    field.dataset.day = pos.toFixed(2); hero.classList.toggle('gone', pos - today > 9); knob.style.bottom = `${share() * 100}%`; const e = dEn(pos), b = dBn(pos), k = Math.round(pos);
    if (sh === `${k}`) return tell(); sh = `${k}`; $('#k-date').innerHTML = two(e, b); rail.setAttribute('aria-valuenow', Math.round(pos - today)); rail.setAttribute('aria-valuetext', `${e}, ${b}`);
    const w = Math.round((pos - today) / 7); $('#h-when').innerHTML = w < 1 ? two('Today', 'আজ') : two(`${w} week${w > 1 ? 's' : ''} from now`, `${bn(w)} সপ্তাহ পরে`);
    plots.innerHTML = [0, 1, 2, 3].map((p) => { const s = state(p, pos); return `<li><b>${two(s[0], s[1])}</b><span class="st">${two(s[2], s[3])}</span></li>`; }).join(''); tell();
  }
  function run(t) {
    raf = 0; const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (walking) { aim = Math.min(today + 364, aim + dt * 9); if (aim >= today + 364) stop(); }
    pos += (aim - pos) * (reduce() ? 1 : Math.min(1, dt * 7 + 0.02)); if (Math.abs(aim - pos) < 0.04) pos = aim; paint();
    if (walking || pos !== aim) raf = requestAnimationFrame(run); else last = 0;
  }
  const go = (d) => { aim = clamp(d, today, today + 364); if (!raf) raf = requestAnimationFrame(run); };
  function stop() { walking = false; play.setAttribute('aria-pressed', false); play.innerHTML = two('Walk the year', 'বছরটা হাঁটুন'); }
  play.addEventListener('click', () => { if (walking) return stop(); walking = true; if (pos >= today + 363) { pos = aim = today; } setUp(0); play.setAttribute('aria-pressed', true); play.innerHTML = two('Stop here', 'এখানে থামুন'); go(aim); });
  $('#fwd').addEventListener('click', () => { stop(); go(Math.round(aim) + 7); }); $('#back').addEventListener('click', () => { stop(); go(Math.round(aim) - 7); });
  function setUp(u) { field.dataset.up = u; field.setAttribute('aria-label', u ? 'The coming year seen from above, as a woven mat. Each coloured block is a crop.' : 'A field you walk through in time: each step forward is a later week.'); above.setAttribute('aria-pressed', !!u); above.innerHTML = u ? two('Back to the ground', 'মাটিতে নামুন') : two('See it from above', 'উপর থেকে দেখুন'); hero.classList.toggle('is-up', !!u); tell(); }
  above.addEventListener('click', () => { if (field.dataset.up === '1') setUp(0); else { stop(); go(today); setUp(1); } });
  { let on = false; const at = (e) => { const r = rail.getBoundingClientRect(); go(today + clamp(1 - (e.clientY - r.top) / r.height, 0, 1) * 364); }; rail.addEventListener('pointerdown', (e) => { on = true; stop(); setUp(0); rail.setPointerCapture(e.pointerId); at(e); rail.focus({ preventScroll: true }); e.preventDefault(); }); rail.addEventListener('pointermove', (e) => { if (on) at(e); }); for (const n of ['pointerup', 'pointercancel']) rail.addEventListener(n, () => { on = false; });
    rail.addEventListener('keydown', (e) => { const s = { ArrowUp: 7, ArrowRight: 7, ArrowDown: -7, ArrowLeft: -7, PageUp: 28, PageDown: -28 }[e.key]; if (s) go(Math.round(aim) + s); else if (e.key === 'Home') go(today); else if (e.key === 'End') go(today + 364); else return; stop(); e.preventDefault(); }); }
  // the rail shows each harvest as a coloured notch, and the months
  $('#marks').innerHTML = months.map((m) => { const x = rel(m.d, today) / 364; return x < 0.985 && x > 0.02 ? `<i class="mo" style="bottom:${x * 100}%">${two(m.en, m.bn)}</i>` : ''; }).join('') + blocks.filter((b) => crops[b.c]).map((b) => { const x = rel(b.b, today) / 364; return `<i class="cut" style="bottom:${x * 100}%;background:${crops[b.c].c}"></i>`; }).join('');
  // words laid over the view from above
  const X = [-8.4, -3.5, 3.5, 8.4]; $('.tags').innerHTML = blocks.map((b) => { const [e, n] = nm(b.c); return `<span class="${crops[b.c] ? 'sell' : ''}" data-d="${b.a}" data-b="${b.b}" data-x="${X[b.plot]}">${two(e, n)}</span>`; }).join('') + months.map((m) => `<span class="m" data-d="${m.d + 4}" data-x="0">${two(m.en, m.bn)}</span>`).join('') + `<span class="t" data-d="${today}" data-x="-17.6">${two('Today', 'আজ')}</span>`;

  /* ---------- the store ---------- */
  const store = $('[data-view=store]'), sr = $('#s-r'), lots = $('#lots'), peak = (() => { let b = 0, v = -1; for (let d = 14; d < 350; d += 7) { const s = Object.keys(crops).reduce((a, k) => a + stock(k, today + d) / crops[k].t, 0); if (s > v) { v = s; b = d; } } return b; })();
  let sday = today + peak, sel = 'maize'; sr.max = 364; sr.value = 0; const order = ['maize', 'wheat', 'mustard', 'lentil', 'gram', 'moong', 'til'];
  lots.innerHTML = order.map((k) => `<li><button type="button" data-k="${k}"><i style="background:${crops[k].c}"></i><b>${two(crops[k].en, crops[k].bn)}</b><span class="qt"></span><span class="wh"></span></button></li>`).join('');
  const ton = (n) => (n >= 10 ? Math.round(n) : n.toFixed(1).replace('.0', ''));
  const block = (k) => blocks.find((b) => b.c === k);
  function where(k, d) {
    const c = crops[k], b = block(k), n = stock(k, d), x = rel(d, b.a), L = b.b - b.a;
    if (n >= 0.05) return filling(k, d) ? ['coming in from the fields', 'খেত থেকে আসছে'] : [`in the store, sold out by ${dEn(c.out)}`, `গোলায় আছে, ${dBn(c.out)}-এর মধ্যে শেষ`];
    if (x <= L) return [`still in the field, in store from ${dEn(c.from)}`, `এখনও খেতে, গোলায় আসবে ${dBn(c.from)}`];
    if (x <= L + 30) return ['cut, now drying', 'কাটা হয়েছে, শুকোচ্ছে']; return [`sown again on ${dEn(b.a)}`, `আবার বোনা হবে ${dBn(b.a)}`];
  }
  function paintS() {
    store.dataset.day = sday; store.dataset.sel = sel; $('#s-date').innerHTML = two(dEn(sday), dBn(sday)); sr.setAttribute('aria-valuetext', `${dEn(sday)}, ${dBn(sday)}`);
    $$('#lots button').forEach((b) => { const k = b.dataset.k, n = stock(k, sday), w = where(k, sday); b.setAttribute('aria-pressed', k === sel); b.classList.toggle('none', n < 0.05); $('.qt', b).innerHTML = n < 0.05 ? two('0 t', '০ টন') : two(`${ton(n)} t`, `${bn(ton(n))} টন`); $('.wh', b).innerHTML = two(w[0], w[1]); });
    { const n = stock(sel, sday), w = where(sel, sday), t = ton(n < 0.05 ? 0 : n); $('#s-now').innerHTML = two(`<b>${crops[sel].en}, ${t} t</b> ${w[0]}`, `<b>${crops[sel].bn}, ${bn(t)} টন</b> ${w[1]}`); }
    const c = crops[sel], b = block(sel); $('#s-pick').innerHTML = two(`${c.en}: sown ${dEn(b.a)}, ${b.cutEn}. Up to ${c.dry}% moisture, 50 kg bags.`, `${c.bn}: বোনা ${dBn(b.a)}, ${b.cutBn}। আর্দ্রতা সর্বাধিক ${bn(c.dry)}%, ৫০ কেজির বস্তা।`); tell();
  }
  sr.addEventListener('input', () => { sday = today + +sr.value; sweep = false; paintS(); });
  lots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.k; paintS(); });
  $('#s-ask').addEventListener('click', () => { $('#q-crop').value = sel; $('#q-t').value = Math.max(1, Math.round(Math.min(stock(sel, sday), crops[sel].t) / 2)) || 1; setWeek(sday); paintQ(); $('#ask').scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth' }); });
  // the first time the store is seen, run from today to the fullest week
  let sweep = true; const goal = today + peak; sday = goal; sr.value = peak;
  if (!reduce() && 'IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (!es[0].isIntersecting || !sweep) return; io.disconnect(); const t0 = performance.now(), T = 4200; const f = (t) => { if (!sweep) return; const k = clamp((t - t0) / T, 0, 1), z = k * k * (3 - 2 * k); sday = Math.round(today + peak * z); sr.value = sday - today; paintS(); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }, { threshold: 0.35 }); io.observe(store); }

  /* ---------- bulk enquiry ---------- */
  const qc = $('#q-crop'), qw = $('#q-week'); qc.innerHTML = order.map((k) => `<option value="${k}">${crops[k].en} · ${crops[k].bn}</option>`).join('');
  for (let w = 0; w <= 51; w++) { const d = today + w * 7, o = document.createElement('option'); o.value = d; o.textContent = `${dEn(d)} · ${dBn(d)}`; qw.append(o); }
  const setWeek = (d) => { qw.selectedIndex = clamp(Math.round((d - today) / 7), 0, 51); };
  function paintQ() {
    const k = qc.value, c = crops[k], d = +qw.value, n = stock(k, d), t = clamp(+$('#q-t').value || 0, 0, 999), name = $('#q-name').value.trim(), place = $('#q-place').value.trim(), v = $('#verdict'); let e, b, ok = false;
    if (!t) [e, b] = ['Tell us how many tonnes you need.', 'কত টন লাগবে, লিখুন।'];
    else if (n >= t) { ok = true; [e, b] = [`Yes, this fits. We plan to hold ${ton(n)} t of ${c.en.toLowerCase()} that week.`, `হ্যাঁ, হবে। ওই সপ্তাহে গোলায় ${bn(ton(n))} টন ${c.bn} থাকার কথা।`]; }
    else { let q = null; for (let i = 0; i < 52; i++) { const x = d + i * 7; if (stock(k, x) >= t) { q = x; break; } } if (!q && t <= c.t) q = c.full; [e, b] = q ? [`Not that week: we plan to hold ${ton(n)} t. You can have ${ton(t)} t from about ${dEn(q)}.`, `ওই সপ্তাহে ${bn(ton(n))} টন থাকবে। ${bn(ton(t))} টন পাবেন ${dBn(q)} নাগাদ।`] : [`That is more than we grow. Our whole year of ${c.en.toLowerCase()} is ${c.t} t.`, `এত হয় না। সারা বছরে আমাদের ${c.bn} হয় ${bn(c.t)} টন।`]; }
    v.innerHTML = two(e, b); v.classList.toggle('ok', ok);
    $('#slip').innerHTML = `<p lang="en">${name ? esc(name) : 'A buyer'}${place ? `, ${esc(place)},` : ''} needs ${ton(t)} t of ${c.en.toLowerCase()} around ${dEn(d)}. Please send the price, a sample and the moisture reading.</p><p lang="bn">${name ? esc(name) : 'একজন ক্রেতা'}${place ? `, ${esc(place)}` : ''}: ${dBn(d)} নাগাদ ${bn(ton(t))} টন ${c.bn} চাই। দাম, নমুনা আর আর্দ্রতার মাপ জানাবেন।</p>`;
  }
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('#q').addEventListener('input', paintQ); $('#q').addEventListener('submit', (e) => e.preventDefault());
  $('#q-copy').addEventListener('click', async () => { const s = $$('#slip p').filter((p) => p.offsetParent).map((p) => p.textContent).join('\n\n'); let ok = true; try { await navigator.clipboard.writeText(s); } catch (e) { const r = document.createRange(); r.selectNodeContents($('#slip')); const g = getSelection(); g.removeAllRanges(); g.addRange(r); ok = false; } $('#q-note').innerHTML = ok ? two('Copied. This is a demo, so nothing was sent.', 'কপি হল। এটা নমুনা, তাই কিছু পাঠানো হয়নি।') : two('Selected. Copy it from here. Nothing was sent.', 'বেছে দেওয়া হল, এখান থেকে কপি করুন। কিছু পাঠানো হয়নি।'); });

  /* ---------- members ---------- */
  const mat = $('[data-view=mat]'), mr = $('#m-r'), who = $('#who'), book = $('#book'), chat = $('#chat'); let me = 0, week = 30, played = false, mraf = 0;
  who.innerHTML = members.map((m, i) => `<button type="button" data-i="${i}" aria-pressed="${!i}">${two(m.en, m.bn)}</button>`).join('');
  const MSG = { join: () => ['Welcome. Your share receipt is ready at the centre.', 'স্বাগত। আপনার শেয়ারের রসিদ কেন্দ্রে তৈরি আছে।'], seed: (e) => [`${e.en}. ${rs(e.due)} is written in your passbook.`, `${e.bn}। পাসবইয়ে ${bn(rs(e.due))} লেখা হল।`], weigh: (e) => [`${e.en}. Please check the slip before you leave.`, `${e.bn}। যাওয়ার আগে স্লিপ মিলিয়ে নিন।`], pay: (e) => [`${rs(e.rs)} sent to your bank account.`, `আপনার ব্যাঙ্কে ${bn(rs(e.rs))} পাঠানো হল।`] };
  function paintM() {
    mat.dataset.week = week.toFixed(2); mat.dataset.m = me; const m = members[me], d = week * 7, ev = m.ev.filter((e) => e.w <= week + 0.01); $('#m-date').innerHTML = two(dEn(d), dBn(d)); mr.setAttribute('aria-valuetext', `${dEn(d)}, ${dBn(d)}`);
    $$('button', who).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === me)); const key = `${me}/${ev.length}`; if (key !== book.dataset.key) {
      book.dataset.key = key; let sh = 0, due = 0, kg = 0, paid = 0; ev.forEach((e) => { sh += e.sh || 0; due = e.clear ? 0 : due + (e.due || 0); kg += e.kg || 0; paid += e.rs || 0; });
      book.innerHTML = m.ev.map((e, i) => `<li class="${i < ev.length ? `in ${e.k}` : ''}"><time>${two(dEn(e.w * 7), dBn(e.w * 7))}</time><span>${two(e.en, e.bn)}</span><b>${e.sh ? rs(e.sh) : e.due ? rs(e.due) : e.rs ? rs(e.rs) : `${e.kg.toLocaleString('en-IN')} kg`}</b></li>`).join('');
      $('#tot').innerHTML = [['Shares', 'শেয়ার', rs(sh)], ['Owed for inputs', 'বীজ-সারের বাকি', rs(due)], ['Weighed', 'মাপা ফসল', `${kg.toLocaleString('en-IN')} kg`], ['Paid', 'টাকা পেয়েছেন', rs(paid)]].map((t) => `<div><dt>${two(t[0], t[1])}</dt><dd>${t[2]}</dd></div>`).join('');
      const e = ev[ev.length - 1]; if (e) { const q = MSG[e.k](e); chat.innerHTML = `<p lang="bn">${q[1]}</p><p lang="en">${q[0]}</p>`; } else chat.innerHTML = `<p lang="bn">এখনও সদস্য হননি।</p><p lang="en">Not a member yet.</p>`; $('#m-name').innerHTML = two(`${m.en}, ${m.land[0]}`, `${m.bn}, ${m.land[1]}`);
    } tell();
  }
  const weave = (to, T) => { cancelAnimationFrame(mraf); const a = week, t0 = performance.now(); if (reduce()) { week = to; mr.value = week; return paintM(); } const f = (t) => { const k = clamp((t - t0) / T, 0, 1); week = a + (to - a) * k; mr.value = week; paintM(); if (k < 1) mraf = requestAnimationFrame(f); }; mraf = requestAnimationFrame(f); };
  mr.addEventListener('input', () => { cancelAnimationFrame(mraf); played = true; week = +mr.value; paintM(); }); who.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { me = +b.dataset.i; paintM(); } });
  $('#m-run').addEventListener('click', () => { played = true; week = 0; weave(52, 11000); });
  if (!reduce() && 'IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (!es[0].isIntersecting || played) return; io.disconnect(); played = true; week = 4; weave(39, 6500); }, { threshold: 0.4 }); io.observe(mat); }

  const deck = $('.deck'), fitDeck = () => hero.style.setProperty('--deck', `${deck.offsetHeight}px`), refit = () => { fitDeck(); tell(); }; if ('ResizeObserver' in window) new ResizeObserver(refit).observe(deck);
  // without 3D there is nothing to see from above
  setTimeout(() => { if (!html.classList.contains('gl-on')) above.hidden = true; }, 9000);
  setUp(0); stop(); paint(); fitDeck(); paintS(); setWeek(today + peak); paintQ(); mr.value = week; paintM(); $$('.langs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === html.dataset.l));
})();
