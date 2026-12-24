/* Adunu (sample brand): clocks, words, price sums. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = window.ADUNU = window.ADUNU || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];
  const START = {}; ORDER.reduce((d, m) => { START[m] = d; return d + LEN[m]; }, 0);
  const D = (m, d) => START[m - 1] + d - 1;                      // day of the farm year, 1 June = 0
  const dateOf = (n) => { for (let i = 11; i >= 0; i--) { const m = ORDER[i]; if (n >= START[m]) return [n - START[m] + 1, m]; } return [1, 5]; };
  const fire = () => document.dispatchEvent(new Event('viewchange'));
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- menu ---------- */
  const mb = $('.menu-btn'), menu = $('#menu');
  const close = () => { menu.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
  mb.addEventListener('click', () => { const o = menu.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  /* ---------- the year ---------- */
  // page colour through the year; every one keeps dark text easy to read
  const SKY = [[D(6, 1), 'f6d79a'], [D(6, 12), 'dfcfab'], [D(6, 20), 'b7c9cf'], [D(8, 10), 'b4d3cf'], [D(9, 20), 'aedcdf'], [D(10, 15), 'a9dcef'], [D(11, 8), 'f3d58c'], [D(11, 25), 'e9d7b4'], [D(12, 18), 'cfdcea'], [D(1, 12), 'd3dcec'], [D(2, 10), 'ffd0ae'], [D(3, 12), 'ffc89a'], [D(4, 10), 'fbd98c'], [364, 'f6d79a']].map(([d, h]) => [d, [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))]);
  const skyAt = (d) => { for (let i = 1; i < SKY.length; i++) if (d <= SKY[i][0]) { const [a, x] = SKY[i - 1], [b, y] = SKY[i], k = (d - a) / (b - a); return '#' + x.map((v, j) => Math.round(lerp(v, y[j], k)).toString(16).padStart(2, '0')).join(''); } return '#f6d79a'; };
  // the 27 karthes: the star calendar Telugu farmers time their work by
  const KAR = [[6, 8, 'Mrigasira', 'మృగశిర'], [6, 22, 'Arudra', 'ఆరుద్ర'], [7, 6, 'Punarvasu', 'పునర్వసు'], [7, 20, 'Pushyami', 'పుష్యమి'], [8, 3, 'Aslesha', 'ఆశ్లేష'], [8, 17, 'Makha', 'మఖ'], [8, 31, 'Pubba', 'పుబ్బ'], [9, 13, 'Uttara', 'ఉత్తర'], [9, 27, 'Hasta', 'హస్త'], [10, 11, 'Chitta', 'చిత్త'], [10, 24, 'Swati', 'స్వాతి'], [11, 6, 'Visakha', 'విశాఖ'], [11, 20, 'Anuradha', 'అనూరాధ'], [12, 3, 'Jyeshta', 'జ్యేష్ఠ'], [12, 16, 'Moola', 'మూల'], [12, 29, 'Purvashadha', 'పూర్వాషాఢ'], [1, 11, 'Uttarashadha', 'ఉత్తరాషాఢ'], [1, 24, 'Sravanam', 'శ్రవణం'], [2, 6, 'Dhanishta', 'ధనిష్ఠ'], [2, 19, 'Satabhisham', 'శతభిషం'], [3, 4, 'Purvabhadra', 'పూర్వాభాద్ర'], [3, 18, 'Uttarabhadra', 'ఉత్తరాభాద్ర'], [3, 31, 'Revati', 'రేవతి'], [4, 14, 'Aswini', 'అశ్విని'], [4, 28, 'Bharani', 'భరణి'], [5, 11, 'Krittika', 'కృత్తిక'], [5, 25, 'Rohini', 'రోహిణి']].map(([m, d, n, t]) => [D(m, d), n, t]);
  const karAt = (d) => { let k = KAR[26]; for (const x of KAR) if (x[0] <= d) k = x; return k; };
  // what the farm is doing: from day, English, Telugu
  const SAY = [
    [6, 1, 'Bare ground before the rains. We walk the plot and take soil samples.', 'వాన కోసం ఎదురుచూస్తున్న నేల. మీతో కలిసి పొలం చూసి మట్టి నమూనాలు తీసుకుంటాం.'],
    [6, 8, 'First rains. We plough, and tomato seed goes into nursery trays.', 'తొలకరి వానలు. దుక్కి దున్ని, నర్సరీ ట్రేలలో టమాటా విత్తనాలు వేస్తాం.'],
    [6, 14, 'Steel posts go in for the net house, a row at a time.', 'నెట్ హౌస్ కోసం వరుసగా స్టీలు స్తంభాలు నాటుతున్నాం.'],
    [6, 21, 'The shade net goes on, roof first and then the sides.', 'షేడ్ నెట్ కడుతున్నాం. ముందు పైకప్పు, తర్వాత పక్కలు.'],
    [6, 29, 'Beds are raised. Drip lines and silver mulch follow.', 'బెడ్లు వేసి, డ్రిప్ పైపులు, మల్చింగ్ షీటు పరుస్తున్నాం.'],
    [7, 8, 'Tomato saplings go in, two rows to a bed.', 'టమాటా నారు నాటుతున్నాం. ఒక్కో బెడ్డుకు రెండు వరుసలు.'],
    [7, 12, 'Rain outside, drip inside. Green manure grows on the open half.', 'బయట వానలు, లోపల డ్రిప్. మిగతా సగంలో పచ్చిరొట్ట పైరు.'],
    [8, 9, 'Tomatoes are in flower. The green manure is turned in to feed the soil.', 'టమాటా పూత మీద ఉంది. పచ్చిరొట్టను నేలలో కలియదున్నుతాం.'],
    [9, 1, 'Chilli saplings go into the open field.', 'బయటి పొలంలో మిర్చి నారు నాటుతున్నాం.'],
    [9, 5, 'The tomatoes are filling out. First picking is close.', 'టమాటా కాయలు ఊరుతున్నాయి. మొదటి కోత దగ్గరపడింది.'],
    [9, 16, 'Tomato picking, every ten days. The van comes the same morning.', 'పది రోజులకోసారి టమాటా కోతలు. అదే ఉదయం వ్యాను వస్తుంది.'],
    [11, 14, 'The tomatoes are finished. Beds are cleared and fed with compost.', 'టమాటా పంట ముగిసింది. బెడ్లు శుభ్రం చేసి కంపోస్టు వేస్తాం.'],
    [11, 24, 'Sweet peppers go into the net house.', 'నెట్ హౌస్‌లో క్యాప్సికం నారు నాటుతున్నాం.'],
    [11, 28, 'Peppers settle in under the net. Green chillies hang outside.', 'నెట్ కింద క్యాప్సికం కుదురుకుంటోంది. బయట పచ్చి మిర్చి కాపు.'],
    [12, 14, 'Chillies turn red outside. Under the net, the peppers start to flower.', 'బయట మిర్చి ఎర్రబడుతోంది. నెట్ కింద క్యాప్సికం పూత మొదలైంది.'],
    [1, 5, 'First red chilli picking. They dry in the sun beside the track.', 'మొదటి పండు మిర్చి కోత. దారి పక్కన ఎండలో ఆరబెడుతున్నాం.'],
    [2, 2, 'Sweet peppers are ready. A second picking of chilli dries outside.', 'క్యాప్సికం కోతకు వచ్చింది. రెండో కోత మిర్చి బయట ఆరుతోంది.'],
    [3, 5, 'The last chilli picking dries. Peppers are nearly done.', 'చివరి కోత మిర్చి ఆరుతోంది. క్యాప్సికం ముగింపుకు వచ్చింది.'],
    [3, 24, 'Both crops come out. Every crate this year has been paid for.', 'రెండు పంటలూ ముగిశాయి. ఈ ఏడాది ప్రతి క్రేటుకూ డబ్బు అందింది.'],
    [4, 4, 'The ground rests. Nets are washed and mended.', 'నేలకు విశ్రాంతి. నెట్లు కడిగి, చిరుగులు బాగుచేస్తాం.'],
    [4, 13, 'A clear sheet over the beds lets the April sun clean the soil.', 'బెడ్లపై ప్లాస్టిక్ షీటు. ఎండ వేడికి నేలలోని తెగుళ్లు తగ్గుతాయి.'],
    [5, 24, 'The sheet comes off. Time to plan the next year.', 'షీటు తీసేశాం. వచ్చే ఏడాది ప్రణాళిక వేసే సమయం.'],
  ].map(([m, d, e, t]) => [D(m, d), e, t]);
  const sayAt = (d) => { let k = SAY[0]; for (const x of SAY) if (x[0] <= d) k = x; return k; };

  const now = new Date(), today = now.getMonth() === 1 && now.getDate() === 29 ? D(2, 28) : D(now.getMonth() + 1, now.getDate());
  const dr = $('#d-r'), dock = $('#dock'), play = $('#play'), langB = $('#d-lang'), farm = $('[data-view=farm]'), soilV = $('[data-view=soil]'), say = $('#d-say');
  let day = today, te = false, timer = 0;
  function setDay(d, from) {
    day = clamp(d, 0, 364); const n = Math.round(day), [dd, m] = dateOf(n), k = karAt(n), s = sayAt(n);
    A.sky = skyAt(day); document.documentElement.style.setProperty('--sky', A.sky); $('meta[name=theme-color]').content = A.sky;
    if (from !== 'r') dr.value = n;
    farm.dataset.day = soilV.dataset.day = day.toFixed(2);
    const ds = `${dd} ${MN[m]}`; $('#d-date').textContent = ds; $('#d-kar').innerHTML = `<i>${k[1]}</i> <i lang="te">${k[2]}</i>`;
    say.textContent = te ? s[2] : s[1]; if (te) say.lang = 'te'; else say.removeAttribute('lang');
    dr.setAttribute('aria-valuetext', `${ds}, ${k[1]} karthe. ${s[1]}`);
    drawNow(n, ds, s); fire();
  }
  dr.addEventListener('input', () => { stop(); setDay(+dr.value, 'r'); });
  langB.addEventListener('click', () => { te = !te; dock.classList.toggle('te', te); langB.setAttribute('aria-pressed', te); langB.innerHTML = te ? '<span>English</span>' : '<span>తెలుగు</span>'; langB.lang = te ? 'en' : 'te'; setDay(day); });
  function stop() { if (!timer) return; cancelAnimationFrame(timer); timer = 0; play.setAttribute('aria-pressed', 'false'); play.setAttribute('aria-label', 'Play the year'); setDay(Math.round(day)); }
  play.addEventListener('click', () => {
    if (timer) { stop(); return; }
    play.setAttribute('aria-pressed', 'true'); play.setAttribute('aria-label', 'Stop'); let last = performance.now(), gone = 0;
    // a year takes about 45 seconds, slower while things are built and picked
    const step = (t) => { const dt = Math.min(0.25, (t - last) / 1000); last = t; const busy = (day > D(6, 7) && day < D(7, 13)); const add = dt * (busy ? 4.2 : 9.5); gone += add; let d = day + add; if (d >= 364.5) d -= 364.5; if (gone >= 364) { timer = 0; play.setAttribute('aria-pressed', 'false'); play.setAttribute('aria-label', 'Play the year'); setDay(today); return; } setDay(d); timer = requestAnimationFrame(step); };
    timer = requestAnimationFrame(step);
  });

  /* ruler and year sheet */
  const pc = (d) => (d / 364 * 100).toFixed(2) + '%';
  $('#r-mon').innerHTML = ORDER.map((m) => `<span style="left:${pc(START[m])}">${MN[m]}</span>`).join('');
  const C = { build: '#4a5566', tom: '#c92a0b', pep: '#a86a00', chi: '#8c1408', green: '#3d7a22', rest: '#6f6a5e', visit: '#0b5f46' };
  const ROWS = [
    ['Building', [[6, 3, 6, 13, 'Soil', C.build], [6, 15, 6, 29, 'Net', C.build], [6, 30, 7, 9, 'Drip', C.build], [4, 14, 5, 25, 'Sun-clean beds', C.rest]]],
    ['Under the net', [[7, 8, 9, 15, 'Tomato grows', C.green], [9, 17, 11, 12, 'Tomato picking', C.tom], [11, 24, 1, 31, 'Sweet pepper grows', C.green], [2, 3, 3, 26, 'Pepper picking', C.pep]]],
    ['Open field', [[6, 16, 8, 12, 'Green manure', C.green], [9, 1, 1, 4, 'Chilli grows and turns red', C.green], [1, 6, 3, 23, 'Pick and dry chilli', C.chi]]],
  ];
  const visits = []; for (let d = D(7, 11); d < D(3, 28); d += 10) visits.push(d);
  $('#r-bars').innerHTML = ROWS.slice(1).map(([, l], r) => l.map(([a, b, c, d, , col]) => `<i style="left:${pc(D(a, b))};width:${pc(D(c, d) - D(a, b))};top:${r * 45}%;background:${col}"></i>`).join('')).join('');
  $('#gantt').innerHTML = `<div class="g-in">${ORDER.map((m) => `<div class="g-m" style="left:${pc(START[m])}">${MN[m]}</div>`).join('')}${ROWS.map(([n, l]) => `<div class="g-row"><h3>${n}</h3>${l.map(([a, b, c, d, t, col]) => `<button type="button" data-a="${D(a, b)}" data-b="${D(c, d)}" style="left:${pc(D(a, b))};width:${pc(D(c, d) - D(a, b))};background:${col}" ${D(c, d) - D(a, b) < 16 ? ' class="sm"' : ''}>${t}</button>`).join('')}</div>`).join('')}<div class="g-row"><h3>Our visits</h3>${visits.map((d) => { const [x, m] = dateOf(d); return `<button type="button" class="dot" data-a="${d}" data-b="${d + 1}" style="left:${pc(d)};background:${C.visit}" aria-label="Visit on ${x} ${MN[m]}"></button>`; }).join('')}</div><div class="g-line" id="g-line"></div></div>`;
  const gb = $$('#gantt button'), gl = $('#g-line');
  gb.forEach((b) => b.addEventListener('click', () => { stop(); const a = +b.dataset.a, z = +b.dataset.b; setDay(b.classList.contains('dot') ? a : Math.round(lerp(a, z, 0.45))); }));
  function drawNow(n, ds, s) { gl.style.left = pc(n); gb.forEach((b) => b.classList.toggle('on', n >= +b.dataset.a && n <= +b.dataset.b)); $('#g-now').textContent = `${ds}: ${s[1]}`; }
  const gScroll = () => { const g = $('#gantt'); if (g.scrollWidth > g.clientWidth) g.scrollLeft = day / 364 * g.scrollWidth - g.clientWidth / 2; };

  // the dock stays while the calendar matters, and steps aside after that
  const inView = new Set(), io = new IntersectionObserver((l) => { l.forEach((e) => { if (e.isIntersecting) inView.add(e.target.id); else inView.delete(e.target.id); }); dock.classList.toggle('away', !(inView.has('top') || inView.has('soil') || inView.has('year')) || inView.has('spot')); if (dock.classList.contains('away')) stop(); }, { rootMargin: '-20% 0px -45% 0px' });
  ['top', 'soil', 'year', 'spot'].forEach((i) => io.observe(document.getElementById(i)));

  /* ---------- a day in the soil ---------- */
  const clockT = (h) => { const m = Math.round((h % 24) * 60 / 5) * 5, H = Math.floor(m / 60) % 24, x = m % 60; return `${H % 12 || 12}:${String(x).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
  const M0 = [[0, 21.5], [6, 19], [6.7, 31], [8, 30], [10, 27.5], [12, 24], [14, 20.5], [16.5, 18], [16.9, 25], [18, 24.4], [20, 23.8]], mo = (h) => { for (let i = 1; i < M0.length; i++) if (h <= M0[i][0]) return lerp(M0[i - 1][1], M0[i][1], (h - M0[i - 1][0]) / (M0[i][0] - M0[i - 1][0])); return 23; };
  const so = $('#so-r');
  function soil() {
    const h = +so.value, m = mo(h), x = (v) => (v - 5) / 15 * 600, y = (v) => 150 - (v - 14) / 19 * 150; soilV.dataset.hour = h; $('#so-time').textContent = clockT(h);
    $('#so-say').textContent = `${Math.round(m)}% water. ` + (h < 6 ? 'The night left some, not enough for the day.' : h <= 6.7 ? 'The drip is running, before the sun is up.' : h < 9 ? 'The water spreads sideways and down to the roots.' : h < 12.5 ? 'The plant drinks faster as the sun climbs.' : h < 16.4 ? 'The hottest hours. The sensor is watching for 18%.' : h <= 17 ? 'It reached 18%, so the valve opened for 20 minutes.' : 'Topped up for the evening. The valve is shut.');
    const pts = []; for (let v = 5; v <= 20; v += 0.1) pts.push(`${x(v).toFixed(1)},${y(mo(v)).toFixed(1)}`);
    $('#so-chart').innerHTML = `<path d="M${pts.join('L')}L600,150L0,150Z" fill="#17202b" opacity=".14"/><path d="M${pts.join('L')}" fill="none" stroke="#17202b" stroke-width="2.500" vector-effect="non-scaling-stroke"/><path d="M0,${y(18)}H600" stroke="#c92a0b" stroke-width="2" stroke-dasharray="6 6" vector-effect="non-scaling-stroke"/><path d="M${x(h)},0V150" stroke="#c92a0b" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
    so.setAttribute('aria-valuetext', `${clockT(h)}, ${Math.round(m)} per cent water`); fire();
  }
  so.addEventListener('input', soil);

  /* ---------- two weeks, three endings ---------- */
  const sp = $('#sp-r'), spV = $('[data-view=spot]'); let spT = 0, CUR = null;
  // the same small sum as in the scene, for the count and the lines
  const TI = (() => { let s = 77; const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, l = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) { const x = i - 2.2, z = j - 3.1, w = 1 - 0.32 * Math.max(0, x / (Math.hypot(x, z) + 0.01)); l.push(Math.max(0, Math.hypot(x, z * 1.15) * 2.5 * w + (R() - 0.35) * 1.9)); } l[32] = 0; return l; })();
  const lost = (d, v) => TI.filter((t) => t <= v + 0.5 && Math.min(d, v + 0.6) - t > 0.5).length;
  function spot() {
    const d = +sp.value, v = +$('#sp-v input:checked').value; spV.dataset.d = d; spV.dataset.visit = v; const n = lost(d, v), D0 = Math.floor(d + 0.001);
    $('#sp-day').textContent = `Day ${D0}`;
    const pl = (k) => `${k} ${k === 1 ? 'plant' : 'plants'}`;
    $('#sp-say').textContent = d < 0.6 ? 'One plant in 60 has its first spots.' : d < v ? `${pl(n)} of 60 ${n === 1 ? 'has' : 'have'} spots. ${v === 3 ? 'You sent us a photo.' : 'Nobody has noticed yet.'}` : d < v + 1.3 ? `Sick plants come out, and the rest are checked leaf by leaf.` : `${pl(n)} lost, ${60 - n} still standing.`;
    if (v === 99 && d >= 13.9) $('#sp-say').textContent = `${n} of 60 plants have it, and it is in the next row.`;
    const x = (q) => q / 14 * 600, y = (q) => 166 - q / 60 * 160, line = (vv) => { const p = []; for (let q = 0; q <= 14.01; q += 0.2) p.push(`${x(q).toFixed(1)},${y(lost(q, vv)).toFixed(1)}`); return 'M' + p.join('L'); };
    CUR = CUR || { 3: line(3), 8: line(8), 99: line(99) };
    $('#sp-chart').innerHTML = [99, 8, 3].sort((a, b) => (a === v) - (b === v)).map((q) => `<path d="${CUR[q]}" fill="none" stroke="#17202b" stroke-opacity="${q === v ? 1 : 0.38}" stroke-width="${q === v ? 5 : 2.5}" vector-effect="non-scaling-stroke"/>`).join('') + `<path d="M${x(d)},0V170" stroke="#8f1a03" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
    sp.setAttribute('aria-valuetext', `Day ${D0}. ${$('#sp-say').textContent}`); fire();
  }
  const spStop = () => { cancelAnimationFrame(spT); spT = 0; $('#sp-run').textContent = 'Run the two weeks'; };
  sp.addEventListener('input', () => { spStop(); spot(); }); $('#sp-v').addEventListener('change', () => { spot(); });
  $('#sp-run').addEventListener('click', () => { if (spT) { spStop(); return; } if (reduce.matches) { sp.value = 14; spot(); return; } if (+sp.value > 13.5) sp.value = 0; let last = performance.now(); $('#sp-run').textContent = 'Stop'; const st = (t) => { const v = +sp.value + Math.min(0.25, (t - last) / 1000) * 1.7; last = t; pos = Math.min(14, pos + (v - +sp.value)); sp.value = pos; spot(); if (pos >= 14) { spStop(); return; } spT = requestAnimationFrame(st); }; let pos = +sp.value; spT = requestAnimationFrame(st); });

  /* ---------- picked to paid ---------- */
  const tr = $('#tr-r'), trV = $('[data-view=trip]');
  const TR = [
    [5.5, 6.5, 'Picked', 'Tomatoes are picked at first light, while they are cool.'],
    [8.6, 9.6, 'Graded', 'At a table by the field: grade A, grade B and the ones for sauce. You stand at the same table.'],
    [10.6, 11.6, 'Weighed', '186 kg on the scale. The price was sent to you last evening, so you know the amount now.'],
    [17.2, 21, 'On the road', 'The van leaves after sunset. Cool night air is kinder to ripe tomatoes.'],
    [28.8, 31, 'Sold', 'Early next morning the crates reach the buyer.'],
    [34.2, 58.5, 'Paid', 'The buyer has confirmed. Your money is on its way.'],
  ];
  $('#tr-steps').innerHTML = TR.map((s, i) => `<button type="button" data-i="${i}">${s[2]}</button>`).join('');
  let trT = 0; const trTo = (h) => { cancelAnimationFrame(trT); if (reduce.matches) { tr.value = h; trip(); return; } const a = +tr.value, t0 = performance.now(), dur = 900 + Math.min(2600, Math.abs(h - a) * 130); const st = (t) => { const k = Math.min(1, (t - t0) / dur), e = k * k * (3 - 2 * k); tr.value = lerp(a, h, e); trip(); if (k < 1) trT = requestAnimationFrame(st); }; trT = requestAnimationFrame(st); };
  function trip() {
    const h = +tr.value; let i = 0; TR.forEach((s, k) => { if (h >= s[0]) i = k; }); trV.dataset.h = h; $('#tr-time').textContent = `Day ${Math.floor(h / 24) + 1}, ${clockT(h)}`;
    let t = TR[i][3]; if (i === 2 && h > 13) t = 'Loaded and covered. The van waits for the heat to pass.'; if (i === 5 && h >= 57.8) t = 'The money is in your account, 48 hours after the scale. The message has the weight, the grade and the rate.';
    $('#tr-say').textContent = t; $$('#tr-steps button').forEach((b, k) => b.setAttribute('aria-current', k === i)); tr.setAttribute('aria-valuetext', `${$('#tr-time').textContent}. ${t}`); fire();
  }
  tr.addEventListener('input', () => { cancelAnimationFrame(trT); trip(); }); $('#tr-steps').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) trTo(TR[+b.dataset.i][1]); });

  /* ---------- plan my acre ---------- */
  const st = $('#p-start'); { const o = []; for (let i = 0; i < 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() + 1 + i, 1); o.push(`<option value="${d.getFullYear()}-${d.getMonth()}">${d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</option>`); } st.innerHTML = o.join(''); }
  const CROP = { t: ['tomato', 70, 126], p: ['sweet pepper', 72, 125], c: ['cucumber', 42, 88] }, inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  let planText = '';
  function plan() {
    const [y, m] = st.value.split('-').map(Number), sq = +$('#p-sq').value, extra = Math.ceil(Math.max(0, sq - 300) / 100) * 1, c = CROP[$('#p-crop').value], at = (n) => { const d = new Date(y, m, 1 + n); return `${d.getDate()} ${MN[d.getMonth()]}`; };
    const pd = 36 + extra, list = [[at(2), 'We walk the plot and take soil samples'], [at(13), 'Steel posts go in'], [at(28 + extra), 'Net is on, beds and drip begin'], [at(pd), `${c[0][0].toUpperCase() + c[0].slice(1)} saplings go in`], [at(pd + c[1]), 'First picking', 1], [at(pd + c[1] + 2), 'First money in your account', 1], [at(pd + c[2]), 'Last picking']];
    $('#p-sqo').textContent = `${sq.toLocaleString('en-IN')} sq m`; $('#p-list').innerHTML = list.map(([d, t, k]) => `<li${k ? ' class="key"' : ''}><b>${d}</b><span>${t}</span></li>`).join(''); const sum = sq * 810 + 6500; $('#p-sum').textContent = inr(sum);
    const nm = $('#p-name').value.trim(), pl = $('#p-place').value.trim();
    planText = `Hello Adunu,${nm ? ` this is ${nm}` : ''}${pl ? `${nm ? ' from' : ' I am from'} ${pl}` : ''}.\nI want to start ${$('#p-way').value}: a net house of ${sq} sq m, first crop ${c[0]}, starting ${st.selectedOptions[0].textContent}.\n\n${list.map((l) => `${l[0]}: ${l[1]}`).join('\n')}\n\nNet house, drip and one sensor: about ${inr(sum)}`;
  }
  $('#f').addEventListener('input', plan); $('#f').addEventListener('submit', (e) => e.preventDefault());
  $('#p-copy').addEventListener('click', async () => { const n = $('#p-note'); try { await navigator.clipboard.writeText(planText); n.textContent = 'Copied. This is a demo, so nothing was sent.'; } catch (e) { n.textContent = 'Your browser did not allow copying. This is a demo, so nothing was sent.'; } });

  new ResizeObserver(() => { if (dock.offsetHeight) document.documentElement.style.setProperty('--dock', dock.offsetHeight + 'px'); }).observe(dock);
  setDay(today); soil(); spot(); trip(); plan(); gScroll(); addEventListener('resize', gScroll);
})();
