/* Tasalli (sample): the name on the tube, tests and tubes, the spin, the abacus,
   the home visit and the slip. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const soft = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  const menuBtn = $('.menu-btn'), links = $('#links');
  menuBtn.addEventListener('click', () => { const o = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  /* ---------- your name ---------- */
  let name = ''; const hv = $('#hv'), rk = $('#rk');
  const delhi = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), g = (t) => +p.find((x) => x.type === t).value; return g('hour') * 60 + g('minute'); };
  function setName(v, from) {
    name = v.trim(); hv.dataset.name = name || 'Your name'; rk.dataset.name = name || 'Your name';
    for (const i of [$('#nm'), $('#o-name')]) if (i !== from) i.value = v; hv.setAttribute('aria-label', `A purple-cap blood tube lying on its side with ${name || 'your name'} written on the label.`); slip(); changed();
  }
  ['#nm', '#o-name'].forEach((s) => $(s).addEventListener('input', (e) => setName(e.target.value, e.target)));
  const tick = () => { hv.dataset.time = clock(delhi()); changed(); }; tick(); setInterval(tick, 20000);

  /* ---------- tests: cap, short code, price, hours without food, next-day report ---------- */
  const TEST = {
    cbc: ['Complete blood count', 'CBC', 'lav', 250, 0], fbs: ['Sugar, fasting', 'Sugar F', 'grey', 80, 8], pps: ['Sugar, 2 hours after food', 'Sugar PP', 'grey2', 80, 0], a1c: ['Three-month sugar (HbA1c)', 'HbA1c', 'lav', 400, 0],
    lip: ['Cholesterol (lipid profile)', 'Lipid', 'gold', 450, 9], lft: ['Liver (LFT)', 'LFT', 'gold', 500, 10], kft: ['Kidney (KFT)', 'KFT', 'gold', 500, 0], tsh: ['Thyroid (TSH)', 'TSH', 'gold', 300, 0], b12: ['Vitamin B12', 'B12', 'gold', 800, 6, 1], vtd: ['Vitamin D', 'Vit D', 'gold', 900, 0, 1], inr: ['Clotting time (PT/INR)', 'PT/INR', 'blue', 300, 0],
  };
  const DRAW = ['blue', 'gold', 'lav', 'grey', 'grey2'], ML = { blue: 2.7, gold: 3.5, lav: 2, grey: 2, grey2: 2 }, CAPN = { blue: 'Blue cap', gold: 'Gold cap', lav: 'Purple cap', grey: 'Grey cap', grey2: 'Grey cap' };
  let picked = ['cbc', 'fbs', 'lip', 'tsh'], when = 420;
  const list = $('#t-list'); Object.entries(TEST).forEach(([k, t]) => { const b = el('button', 'test'); b.type = 'button'; b.dataset.k = k; b.dataset.cap = t[2].replace('2', ''); const n = el('span', '', t[0]), c = el('small', '', CAPN[t[2]]); n.append(c); b.append(el('i'), n, el('b', '', rs(t[3]))); b.addEventListener('click', () => { picked = picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]; tests(); }); list.append(b); });
  $$('.quick button').forEach((b) => b.addEventListener('click', () => { picked = { year: ['cbc', 'fbs', 'a1c', 'lip', 'lft', 'kft', 'tsh', 'b12', 'vtd'], sugar: ['fbs', 'pps', 'a1c'], none: [] }[b.dataset.q]; tests(); }));
  const sel = $('#t-when'); for (let m = 360; m <= 1230; m += 30) { const o = el('option', '', clock(m)); o.value = m; sel.append(o); }
  sel.addEventListener('change', () => setWhen(+sel.value));
  const fast = () => Math.max(0, ...picked.map((k) => TEST[k][4]));
  function eatBy() { const f = fast(); if (!f) return ''; const m = when - f * 60; return clock(m) + (m < 0 ? ' the night before' : ''); }
  const spoon = (ml) => { const q = Math.round(ml / 5 * 2) / 2, w = Math.floor(q), h = q % 1 ? '½' : ''; return q <= 0.5 ? 'about half a teaspoon' : `about ${w || ''}${h} teaspoon${q > 1 ? 's' : ''}`; };
  function tests() {
    const by = {}; Object.keys(TEST).forEach((k) => { if (picked.includes(k)) (by[TEST[k][2]] ||= []).push(TEST[k][1]); });
    const tubes = DRAW.filter((d) => by[d]).map((d) => ({ k: d.replace('2', ''), c: by[d] })), ml = DRAW.reduce((a, d) => a + (by[d] ? ML[d] : 0), 0), sum = picked.reduce((a, k) => a + TEST[k][3], 0);
    rk.dataset.tubes = JSON.stringify(tubes); $$('.test', list).forEach((b) => b.setAttribute('aria-pressed', String(picked.includes(b.dataset.k))));
    $('#t-tubes').textContent = tubes.length ? `${tubes.length} tube${tubes.length > 1 ? 's' : ''}` : 'An empty rack'; $('#t-ml').textContent = tubes.length ? `${ml.toFixed(1).replace('.0', '')} ml of blood, ${spoon(ml)}` : 'Tap a test to fill it';
    const f = fast(), e = $('#t-eat'); e.textContent = '';
    if (!picked.length) e.append('Pick a test and we will tell you when to stop eating.'); else if (f) e.append('Finish eating by ', el('b', '', eatBy()), `. That is ${f} hours without food. Plain water is fine.${when > 600 ? ' A morning time is easier.' : ''}`); else e.append(el('b', '', 'Eat as usual'), '. None of these need an empty stomach.');
    if (picked.includes('pps')) e.append(' For the second sugar tube, come back 2 hours after you start your meal.');
    if (picked.length) e.append(' Do not stop any medicine unless your doctor tells you to.');
    const late = picked.some((k) => TEST[k][5]); $('#t-ready').textContent = !picked.length ? '' : late ? 'Report on WhatsApp by 6 PM the next day. Vitamins take the longest.' : when <= 720 ? 'Report on WhatsApp by 6 PM the same day.' : 'Report on WhatsApp by 11 AM the next day.';
    $('#t-sum').textContent = picked.length ? rs(sum) : ''; slip(); changed();
  }

  /* ---------- the spin ---------- */
  const sp = $('#sp'), go = $('#s-go'), lay = $$('#s-lay li'); let run = 0;
  function spinTo(p) { sp.dataset.done = p.toFixed(3); $('#s-time').textContent = p >= 1 ? 'Done. 10 minutes' : `${Math.floor(p * 10)} of 10 minutes`; lay[0].classList.toggle('on', p > 0.55); lay[1].classList.toggle('on', p > 0.75); lay[2].classList.toggle('on', p > 0.35); changed(); }
  go.addEventListener('click', () => {
    if (run) return; const end = () => { run = 0; sp.dataset.spin = '0'; spinTo(1); go.textContent = 'Spin another'; go.disabled = false; }; go.disabled = true; go.textContent = 'Spinning'; spinTo(0); sp.dataset.spin = '1';
    if (soft.matches) { end(); return; } const t0 = performance.now(); run = setInterval(() => { const p = (performance.now() - t0 - 500) / 5200; if (p >= 1) { clearInterval(run); end(); } else spinTo(Math.max(0, p)); }, 50);
  });

  /* ---------- the abacus ---------- */
  // n: names, u: unit, min/max: ends of the wire, r: usual range [low, high] (f and m where they differ), v: result, p: last report
  const R = [
    { n: ['Haemoglobin', 'हीमोग्लोबिन'], u: 'g/dL', min: 7, max: 20, r: { f: [12.1, 15.1], m: [13.8, 17.2] }, d: 1, v: 11.4, p: 10.2, w: ['The part of your red blood cells that carries oxygen.', 'लाल रक्त कोशिकाओं का वह हिस्सा जो ऑक्सीजन पहुँचाता है।'] },
    { n: ['Sugar, fasting', 'शुगर, खाली पेट'], u: 'mg/dL', min: 50, max: 190, r: [70, 99], d: 0, v: 92, p: 108, w: ['Sugar in your blood after at least 8 hours without food.', 'कम से कम 8 घंटे खाली पेट रहने के बाद खून में शुगर।'] },
    { n: ['HbA1c', 'HbA1c'], u: '%', min: 4, max: 10, r: [null, 5.6], under: '5.7', d: 1, v: 5.4, p: 6, w: ['Your average blood sugar over about three months.', 'पिछले लगभग तीन महीनों की औसत शुगर।'] },
    { n: ['Cholesterol', 'कोलेस्ट्रॉल'], u: 'mg/dL', min: 100, max: 320, r: [null, 199], under: '200', d: 0, v: 212, p: 244, w: ['All the cholesterol in your blood, added up. The full report splits it into LDL, HDL and more.', 'खून का कुल कोलेस्ट्रॉल। पूरी रिपोर्ट में LDL और HDL अलग लिखे होते हैं।'] },
    { n: ['Thyroid (TSH)', 'थायरॉइड (TSH)'], u: 'µU/mL', min: 0, max: 10, r: [0.4, 4.8], d: 1, v: 2.6, p: 3.7, w: ['The signal that tells your thyroid how hard to work.', 'वह संकेत जो थायरॉइड को बताता है कि कितना काम करना है।'] },
    { n: ['Vitamin B12', 'विटामिन B12'], u: 'pg/mL', min: 100, max: 1300, r: [299, 1054], d: 0, v: 240, p: 380, w: ['A vitamin your nerves and blood cells need.', 'नसों और रक्त कोशिकाओं के लिए ज़रूरी विटामिन।'] },
  ];
  const V = { in: ['Inside the usual range', 'सामान्य सीमा के अंदर'], lo: ['Below the usual range', 'सामान्य सीमा से कम'], hi: ['Above the usual range', 'सामान्य सीमा से ज़्यादा'] };
  const NX = { in: ['Keep this report. Your doctor can compare the next one with it.', 'यह रिपोर्ट सँभालकर रखिए। अगली रिपोर्ट इससे मिलाकर देखी जा सकती है।'], out: ['One number is not a diagnosis. Show it to your doctor, who may ask for the test again.', 'एक नंबर से बीमारी तय नहीं होती। इसे अपने डॉक्टर को दिखाइए। वे जाँच दोबारा करवा सकते हैं।'] };
  const wr = $('#wr'), rt = $('#r-test'), rg = $('#r-range'); let on = 0, sex = 'f', hi = 0; const range = (x) => Array.isArray(x.r) ? x.r : x.r[sex], fix = (x, v) => (+v).toFixed(x.d);
  wr.dataset.scale = JSON.stringify(R.map((x) => ({ min: x.min, max: x.max })));
  function report() {
    wr.dataset.beads = JSON.stringify(R.map((x) => { const [a, b] = range(x); return { n: x.n[hi], r: a === null ? (hi ? `${x.under}${x.u === '%' ? '%' : ' ' + x.u} से कम` : `under ${x.under}${x.u === '%' ? '%' : ' ' + x.u}`) : (hi ? `${fix(x, a)} से ${fix(x, b)} ${x.u}` : `${fix(x, a)} to ${fix(x, b)} ${x.u}`), lo: a ?? x.min, hi: b, v: +x.v, p: x.p }; })); wr.dataset.on = on;
    const x = R[on], [a, b] = range(x), k = a !== null && x.v < a ? 'lo' : x.v > b ? 'hi' : 'in', card = $('.note-card'); card.lang = hi ? 'hi' : 'en'; card.dataset.k = k;
    if (rt.dataset.l !== String(hi)) { rt.dataset.l = hi; rt.innerHTML = ''; R.forEach((q, i) => { const o = el('option', '', q.n[hi]); o.value = i; rt.append(o); }); } rt.value = on;
    $('#r-val').textContent = fix(x, x.v) + (x.u === '%' ? '%' : ' ' + x.u); $('#r-verdict').textContent = V[k][hi]; $('#r-what').textContent = x.w[hi]; $('#r-next').textContent = NX[k === 'in' ? 'in' : 'out'][hi];
    rg.min = x.min; rg.max = x.max; rg.step = x.d ? 0.1 : 1; rg.value = x.v; rg.setAttribute('aria-valuetext', `${fix(x, x.v)} ${x.u}, ${V[k][hi]}`); changed();
  }
  wr.addEventListener('bead', (e) => { on = e.detail.i; R[on].v = +e.detail.v.toFixed(R[on].d); report(); }); wr.addEventListener('wire', (e) => { on = e.detail; report(); });
  rt.addEventListener('change', () => { on = +rt.value; report(); }); rg.addEventListener('input', () => { R[on].v = +rg.value; report(); });
  $('#r-sex').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sex = b.dataset.v; press($('#r-sex'), sex); report(); } });
  $('#r-lang').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { hi = b.dataset.v === 'hi' ? 1 : 0; press($('#r-lang'), b.dataset.v); report(); } });

  /* ---------- the home visit ---------- */
  const SKY = [[5.5, '#4a4478'], [6.2, '#c98fa6'], [7, '#f6c6a4'], [8.5, '#dbe6ee'], [11, '#a9d8f0'], [15.5, '#b4dcee'], [17, '#ffd29a'], [17.8, '#ef8f79'], [18.6, '#7a4f8e'], [19.6, '#2c2358'], [24, '#1d1744']];
  const HAZE = [[5.5, '#5c5684'], [7, '#ecd3c8'], [8.5, '#e3e9ee'], [11, '#cfe6f1'], [16, '#d6e8ee'], [17.5, '#eab6a0'], [18.6, '#6d5086'], [19.6, '#2f2760'], [24, '#1d1744']];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (T, h) => { let i = 0; while (T[i + 1][0] < h) i++; const [a, A] = T[i], [b, B] = T[i + 1], k = clamp((h - a) / (b - a), 0, 1), x = hex(A), y = hex(B); return '#' + x.map((v, j) => Math.round(v + (y[j] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const lum = (c) => { const L = hex(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]; };
  const home = $('#home'), hm = $('#hm'), hr = $('#h-range'), LINE = ['Ground floor? We are already at the door.', 'First floor, no lift? We climb.', 'Second floor, no lift? We climb.', 'Third floor, no lift? We climb.'], FLN = ['ground floor', 'first floor', 'second floor', 'third floor'];
  const WHAT = { sample: ['Blood sample', 'We carry the tubes, a cold box and a chair pad. Home visit ₹100.'], bp: ['BP and pulse check', 'Ten quiet minutes, two readings, written down for your doctor. ₹150.'], inj: ['Injection', 'Keep your doctor\'s prescription ready. We give only what is written on it. ₹200.'], drip: ['Saline drip', 'Only on your doctor\'s prescription. Someone stays with you until it is finished. ₹600.'] };
  let floor = 3, what = 'sample', where = 'lab';
  function setWhen(m) {
    when = m; const h = m / 60, s = mix(SKY, h); home.style.setProperty('--sky', s); home.style.setProperty('--haze', mix(HAZE, h)); home.style.setProperty('--on', lum(s) > 0.24 ? '#2a1650' : '#fff'); hm.dataset.haze = mix(HAZE, h); hm.dataset.min = m;
    const day = h < 18, k = day ? (h - 5.6) / 12.4 : (h - 17.6) / 6; home.style.setProperty('--x', day ? 4 + clamp(k, 0, 1) * 92 + '%' : 80 + clamp(k, 0, 1) * 14 + '%'); home.style.setProperty('--y', day ? 62 - Math.sin(clamp(k, 0, 1) * Math.PI) * 46 + '%' : '13%'); home.style.setProperty('--orb', day ? '#fff4cf' : '#efe9ff');
    $('#h-time').textContent = clock(m); hr.value = m; hr.setAttribute('aria-valuetext', clock(m)); sel.value = m; tests();
  }
  hr.addEventListener('input', () => setWhen(+hr.value));
  $('#h-floor').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; floor = +b.dataset.v; press($('#h-floor'), floor); visit(); });
  $('#h-what').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; what = b.dataset.v; press($('#h-what'), what); visit(); });
  function visit() { hm.dataset.floor = floor; $('#h-line').textContent = LINE[floor]; $('#h-say').textContent = WHAT[what][1]; slip(); changed(); }
  $('#h-add').addEventListener('click', () => setWhere('home'));

  /* ---------- the slip ---------- */
  function setWhere(v) { where = v; press($('#o-where'), v); $('#o-addr-f').hidden = v !== 'home'; slip(); }
  $('#o-where').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setWhere(b.dataset.v); });
  function slip() {
    const l = [`Hello Tasalli${name ? ', this is ' + name : ''}.`], ad = $('#o-addr').value.trim(), nt = $('#o-note').value.trim(), atHome = where === 'home', blood = !atHome || what === 'sample';
    if (atHome && !blood) l.push(`I need this at home: ${WHAT[what][0].toLowerCase().replace('bp', 'BP')}.`);
    else l.push(picked.length ? 'I need these tests:\n' + Object.keys(TEST).filter((k) => picked.includes(k)).map((k) => '• ' + TEST[k][0]).join('\n') : 'I have a slip from my doctor and need help choosing the tests.');
    l.push(atHome ? `Please come at ${clock(when)} to the ${FLN[floor]}${ad ? ', ' + ad : ''}.` : `I will come to the lab at ${clock(when)}.`);
    if (blood && fast()) l.push(`I will finish eating by ${eatBy()}.`); if (nt) l.push('Please note: ' + nt);
    if (blood && picked.length) l.push(`Price on the website: ${rs(picked.reduce((a, k) => a + TEST[k][3], 0) + (atHome ? 100 : 0))}${atHome ? ', with the home visit' : ''}`); $('#o-msg').textContent = l.join('\n\n');
  }
  ['#o-addr', '#o-note'].forEach((s) => $(s).addEventListener('input', slip));
  $('#o-send').addEventListener('click', () => { $('#o-said').textContent = 'On a real site this opens WhatsApp with the slip ready. Here, nothing is sent.'; });
  $('#o-copy').addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText($('#o-msg').textContent); ok = true; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#o-msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } $('#o-said').textContent = ok ? 'Copied.' : 'The slip is selected. Copy it from here.'; });

  setName(''); report(); setWhen(420); visit();
})();
