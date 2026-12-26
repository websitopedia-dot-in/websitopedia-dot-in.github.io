/* Phulvaat: where the page is, what is chosen, and every word that changes. scene.js draws it. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, N = 8;
  const state = { stage: 1, guards: {}, dew: 'dew', bag: 'plastic', fed: 0, press: 0, bales: 10, wick: 0 }, G = ['trap', 'perch', 'marigold', 'maize', 'cowpea'];
  let L = 'en', newest = ''; const T = (a, b) => (L === 'mr' ? b : a), n1 = (x) => (Math.round(x * 10) / 10).toString(), kg = (x) => `${n1(x)} ${T('kg', 'किलो')}`, inr = (x) => x.toLocaleString('en-IN');
  const LINT = 0.34, SEED = 0.635; // NCDEX: shares of picked cotton by weight
  const PHU = (window.PHU = { p: 0, free: [], state, sky: ['#bb3466', '#136f80', '#1f63ab', '#2a57b4', '#985410', '#a3401d', '#7b2656', '#191338'], kg: { left: () => kg(100 - state.fed), lint: () => `${T('Lint', 'रुई')} ${kg(state.fed * LINT)}`, seed: () => `${T('Seed', 'सरकी')} ${kg(state.fed * SEED)}` } });

  const guardW = { trap: ['Scent traps: male moths fly in. 2 to an acre', 'कामगंध सापळे: नर पतंग आत अडकतात. एकरी 2'], perch: ['Perches: birds sit here and eat caterpillars. 4 to an acre', 'पक्षी थांबे: पक्षी इथे बसून अळ्या खातात. एकरी 4'], marigold: ['Marigold: its smell hides the cotton from moths', 'झेंडू: त्याच्या वासाने पतंगांना कपाशी सापडत नाही'], maize: ['Maize edge: keeps small sucking pests out', 'मक्याची कड: रस शोषणाऱ्या किडींना बाहेरच अडवते'], cowpea: ['Cowpea: ladybirds live here and eat sucking pests', 'चवळी: इथे राहणारे ढालकिडे रस शोषणाऱ्या किडी खातात'] };
  const say = [
    () => T('Drag the picture sideways to look round it', 'चित्र बाजूला ओढा आणि सगळीकडून बघा'),
    () => [T('4 to 5 weeks after sowing: a tight green bud', 'पेरणीनंतर 4 ते 5 आठवडे: घट्ट हिरवी कळी'), T('60 to 70 days after sowing: it opens cream', 'पेरणीनंतर 60 ते 70 दिवस: फूल दुधी रंगात उमलतं'), T('One night later: pink, and already closing', 'एका रात्रीनंतर: गुलाबी, आणि मिटायला लागलेलं'), T('3 weeks after the flower: a full-size green boll', 'फुलानंतर 3 आठवडे: पूर्ण वाढलेलं हिरवं बोंड'), T('45 to 65 days after the flower: the boll bursts', 'फुलानंतर 45 ते 65 दिवस: बोंड फुटतं')][state.stage],
    () => { const n = G.filter((k) => state.guards[k]).length; return !n ? T('Nobody on guard yet, and the moths know it', 'अजून राखण नाही, आणि पतंगांना ते माहीत आहे') : n === 5 && newest === 'all' ? T('All five on guard', 'पाचही राखणदार हजर') : T(...guardW[state.guards[newest] ? newest : G.find((k) => state.guards[k])]); },
    () => ({ dewplastic: T('Damp, with plastic threads in it: a poor bale', 'ओलसर, त्यात प्लास्टिकचे धागे: गाठ खराब'), dewcloth: T('No plastic, but damp: dry it in the shade first', 'प्लास्टिक नाही, पण ओलसर: आधी सावलीत वाळवा'), sunplastic: T('Dry, but plastic threads get in and stay in', 'कोरडा, पण प्लास्टिकचे धागे शिरतात ते निघत नाहीत'), suncloth: T('Dry and clean: ready for the gin', 'कोरडा आणि स्वच्छ: जिनिंगसाठी तयार') })[state.dew + state.bag],
    () => (state.fed ? T(`${kg(state.fed)} in: ${kg(state.fed * LINT)} of lint, ${kg(state.fed * SEED)} of seed`, `${kg(state.fed)} आत: ${kg(state.fed * LINT)} रुई, ${kg(state.fed * SEED)} सरकी`) : T('100 kg of picked cotton, waiting on top', 'वर 100 किलो वेचलेला कापूस तयार आहे')),
    () => [T('170 kg of loose lint', '170 किलो मोकळी रुई'), T('Once: the air goes out', 'एकदा: हवा निघाली'), T('Twice: half its height', 'दोनदा: उंची निम्मी'), T('Tied with four straps: one bale, 170 kg', 'चार पट्ट्यांनी बांधली: एक गाठ, 170 किलो')][state.press],
    () => T(`${state.bales} ${state.bales > 1 ? 'bales' : 'bale'}: ${inr(state.bales * 170)} kg of lint, from about ${state.bales * 5} quintals of picked cotton`, `${state.bales} ${state.bales > 1 ? 'गाठी' : 'गाठ'}: ${inr(state.bales * 170)} किलो रुई, सुमारे ${state.bales * 5} क्विंटल कापसातून`),
    () => [T('A pinch of clean cotton', 'चिमूटभर स्वच्छ कापूस'), T('Rolled: a round base and a twisted tip', 'वळली: खाली गोल, वर पिळदार टोक'), T('Lit. Good evening', 'दिवा लागला. शुभ संध्याकाळ')][state.wick],
  ];
  const parts = $$('.panel'), says = parts.map((p) => $('.say', p)), dots = $('#dots'), next = $('#next'), prev = $('#prev');
  dots.innerHTML = parts.map((p, i) => `<li><button type="button" data-go="${i}"></button></li>`).join(''); const dot = $$('button', dots);
  function words() {
    says.forEach((e, i) => { const w = say[i](); if (e.textContent !== w) e.textContent = w; });
    $('#o-fed').textContent = kg(state.fed); const r = $('#r-fed'); if (+r.value !== Math.round(state.fed)) r.value = state.fed; r.style.setProperty('--f', `${state.fed}%`);
    $('#b-gin').textContent = state.fed >= 100 ? T('Fill it again', 'पुन्हा भरा') : T('Gin all 100 kg', 'सगळ्या 100 किलोची सरकी काढा'); $('#b-press').textContent = [T('Press', 'दाबा'), T('Press again', 'पुन्हा दाबा'), T('Press and tie', 'दाबून बांधा'), T('Start a new bale', 'नवी गाठ सुरू करा')][state.press];
    $('#b-lamp').textContent = [T('Roll the wick', 'वात वळा'), T('Light the lamp', 'दिवा लावा'), T('Put it out', 'दिवा शांत करा')][state.wick]; $('#b-guards').textContent = G.every((k) => state.guards[k]) ? T('Clear all', 'सगळे काढा') : T('Add all', 'सगळे आणा');
    $('#msg').textContent = T(`Namaste, I would like ${state.bales} ${state.bales > 1 ? 'bales' : 'bale'} of organic cotton lint. Please tell me the price, the staple length and a day I can visit.`, `नमस्कार, मला सेंद्रिय कापसाच्या ${state.bales} ${state.bales > 1 ? 'गाठी हव्या आहेत' : 'गाठ हवी आहे'}. कृपया भाव, धाग्याची लांबी आणि भेटीचा दिवस कळवा.`); $('#copy').textContent = T('Copy the message', 'संदेश कॉपी करा');
    $$('.seg').forEach((s) => $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(state[s.dataset.key]) === b.dataset.v))); $$('#c-guards [data-v]').forEach((b) => b.setAttribute('aria-pressed', !!state.guards[b.dataset.v]));
    dot.forEach((b, i) => b.setAttribute('aria-label', `${i + 1}. ${$(`h1 [lang=${L}], h2 [lang=${L}]`, parts[i]).textContent}`)); next.textContent = PHU.p > 6.5 ? T('Visit us', 'भेटायला या') : T('Next', 'पुढे'); prev.setAttribute('aria-label', T('Back', 'मागे')); flat();
  }
  const changed = () => { words(); document.dispatchEvent(new CustomEvent('phu')); };

  /* ---------- the walk ---------- */
  const walk = $('.walk'), stops = $('.stops'), stage = $('#stage'); let cur = -1, tick = 0, step = 1;
  const go = (i, how = 'smooth') => scrollTo({ top: walk.offsetTop + i * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : how });
  function where() {
    tick = 0; const p = Math.max(0, Math.min(N - 1, (scrollY - walk.offsetTop) / step)), i = Math.round(p); PHU.p = p;
    parts.forEach((e, k) => { const d = Math.abs(p - k); e.style.opacity = d < 0.22 ? 1 : Math.max(0, 1 - (d - 0.22) / 0.24); });
    if (i !== cur) { cur = i; parts.forEach((e, k) => { e.classList.toggle('on', k === i); e.inert = k !== i; }); dot.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); prev.disabled = !i; html.style.setProperty('--headb', `${headB[i] || 200}px`); if (!html.classList.contains('gl-on')) html.style.setProperty('--sky', PHU.sky[i]); words(); }
    document.dispatchEvent(new CustomEvent('phu', { detail: 'p' }));
  }
  // when the scrolling stops between two stops, finish the step in the direction it was going
  let rest = 0, held = false, wait = 0;
  function settle() {
    const p = (scrollY - walk.offsetTop) / step, end = $('#visit').offsetTop, d = p - rest; if (held || p < 0) return; if (scrollY >= end - 2) { rest = N; return; }
    if (Math.abs(p - Math.round(p)) * step < 2 && p < N - 0.98) { rest = Math.round(p); return; }
    const to = Math.abs(d) < 0.06 ? rest : d > 0 ? Math.ceil(p - 0.06) : Math.floor(p + 0.06); rest = Math.max(0, Math.min(N, to)); if (rest === N) scrollTo({ top: end, behavior: 'smooth' }); else go(rest);
  }
  const later = (ms) => { clearTimeout(wait); wait = setTimeout(settle, ms); };
  addEventListener('scroll', () => later('onscrollend' in window ? 400 : 160), { passive: true }); addEventListener('scrollend', () => later(30));
  addEventListener('touchstart', () => { held = true; }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, (v) => { if (!v.touches.length) { held = false; later(160); } }, { passive: true });
  const headB = [];
  function measure() { // the part of the screen that words and buttons leave free, stop by stop
    step = stops.firstElementChild.offsetHeight || innerHeight; const s = stage.getBoundingClientRect(), W = s.width;
    parts.forEach((p, i) => { const h = $('.head', p).getBoundingClientRect(), d = $('.dock', p).getBoundingClientRect(), side = d.right < W * 0.75, top = $('.nav').getBoundingClientRect().bottom - s.top; headB[i] = h.bottom - s.top; PHU.free[i] = side ? [d.right + 12, top - 6, W - d.right - 28, step - top - 6] : [8, h.bottom - s.top + 8, W - 16, d.top - h.bottom - 14]; });
    if (cur >= 0) html.style.setProperty('--headb', `${headB[cur]}px`); document.dispatchEvent(new CustomEvent('phu', { detail: 'free' })); where();
  }

  /* ---------- taps ---------- */
  let run = 0; const stopRun = () => { cancelAnimationFrame(run); run = 0; };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button, a[data-go]'); if (!b) return;
    if (b.dataset.go) { ev.preventDefault(); go(+b.dataset.go); return; } if (b === next) { cur === N - 1 ? $('#visit').scrollIntoView({ behavior: 'smooth' }) : go(cur + 1); return; } if (b === prev) { go(cur - 1); return; }
    if (b.dataset.lang) { L = b.dataset.lang; html.dataset.l = html.lang = L; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === L)); try { localStorage.setItem('phu-l', L); } catch (e) { /* private mode */ } words(); measure(); return; }
    const seg = b.closest('.seg'), v = b.dataset.v;
    if (seg) state[seg.dataset.key] = isNaN(+v) ? v : +v;
    else if (b.id === 'b-guards') { const all = G.every((k) => state.guards[k]); G.forEach((k) => { state.guards[k] = !all; }); newest = 'all'; }
    else if (b.closest('#c-guards')) { state.guards[v] = !state.guards[v]; newest = v; }
    else if (b.id === 'b-gin') { stopRun(); if (state.fed >= 100) state.fed = 0; else { let was = 0; const roll = (ms) => { state.fed = Math.min(100, state.fed + (was ? Math.min(60, ms - was) : 16) * 0.026); was = ms; if (state.fed < 100) run = requestAnimationFrame(roll); else run = 0; changed(); }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) state.fed = 100; else run = requestAnimationFrame(roll); } }
    else if (b.id === 'b-press') state.press = (state.press + 1) % 4; else if (b.id === 'b-lamp') state.wick = (state.wick + 1) % 3;
    else if (b.id === 'copy') { const done = () => { b.textContent = T('Copied', 'कॉपी झाला'); setTimeout(words, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText($('#msg').textContent) : Promise.reject()).then(done, () => { const r = document.createRange(); r.selectNodeContents($('#msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = T('Selected. Now copy it', 'निवडला. आता कॉपी करा'); setTimeout(words, 2600); }); return; }
    changed();
  });
  $('#r-fed').addEventListener('input', (e) => { stopRun(); state.fed = +e.target.value; changed(); });

  /* ---------- the drawing used when 3D is not available ---------- */
  function flat() {
    if (html.classList.contains('gl-on')) return; const i = Math.max(0, cur), f = PHU.free[i], s = stage.getBoundingClientRect(); const puff = (x, y, r) => [[0, -0.5, 0.62], [-0.62, 0.05, 0.6], [0.62, 0.05, 0.6], [-0.3, 0.5, 0.55], [0.34, 0.5, 0.55], [0, 0, 0.7]].map(([a, b, c]) => `<circle cx="${x + a * r}" cy="${y + b * r}" r="${c * r}" fill="#fffaf0"/>`).join(''), leaf = (x, y, r, a) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${r})" fill="#5fae45" d="M0 0C.2-.5.5-.6 1-.2C.8.3.4.4 0 0"/>`, soil = '<path fill="#3a2620" d="M20 262h360v18H20z"/>'; let d = '';
    if (i === 0) d = `<path stroke="#6d3b2c" stroke-width="7" fill="none" d="M200 270q8-60 0-110"/>${leaf(200, 220, 80, -20)}${leaf(200, 240, -80, 25)}<path fill="#7b4a2b" d="M120 150q80 70 160 0l-40 50h-80z"/>${puff(200, 110, 72)}`;
    if (i === 1) { const k = state.stage; d = `<path stroke="#6d3b2c" stroke-width="7" fill="none" d="M200 280q6-60 0-120"/>${leaf(200, 230, 80, -20)}${leaf(200, 245, -80, 25)}` + (k === 4 ? puff(200, 110, 62) : k === 3 ? '<ellipse cx="200" cy="115" rx="44" ry="56" fill="#7fb243"/>' : [-60, -30, 0, 30, 60].map((a) => `<ellipse cx="200" cy="${k ? 105 : 120}" rx="${[15, 30, 22][k]}" ry="${[44, 62, 54][k]}" transform="rotate(${a * [0.25, 1, 0.55][k]} 200 170)" fill="${k === 2 ? '#ec3f7d' : '#fff0b8'}" stroke="#24121c22"/>`).join('')) + '<path fill="#4f8a35" d="M160 150q40 40 80 0l-20 34h-40z"/>'; }
    if (i === 2) { const g = state.guards; d = soil; for (let x = 60; x < 350; x += 48) d += `<ellipse cx="${x}" cy="226" rx="22" ry="36" fill="#3b8740"/>${puff(x - 7, 212, 6)}${puff(x + 8, 232, 6)}`; if (g.maize) for (let x = 30; x < 380; x += 26) d = `<path stroke="#8cc451" stroke-width="5" d="M${x} 262V120"/>` + d; if (g.trap) d += '<path stroke="#a97b4d" stroke-width="5" d="M204 262V110"/><path fill="#ffd21f" d="M168 108h72v10h-72zM176 122h56l-20 22h-16z"/>'; if (g.perch) d += '<path stroke="#a97b4d" stroke-width="5" d="M108 262V100M86 100h44"/><ellipse cx="108" cy="88" rx="16" ry="9" fill="#15182a"/>'; if (g.marigold) for (let x = 40; x < 370; x += 30) d += `<circle cx="${x}" cy="258" r="9" fill="#ff9a1a"/>`; if (g.cowpea) for (let x = 36; x < 370; x += 48) d += `<ellipse cx="${x}" cy="256" rx="13" ry="7" fill="#a6d65c"/>`; }
    if (i === 3) { d = soil + (state.bag === 'plastic' ? '<path fill="#dfe8f6" d="M120 150h160l10 112H110z"/><path stroke="#1f56c8" stroke-width="9" d="M150 150l-6 112M200 150v112M250 150l6 112"/>' : '<path fill="#ecd9b4" d="M120 150h160l10 112H110z"/><path stroke="#c7376a" stroke-width="6" d="M118 172h164"/>') + puff(160, 130, 38) + puff(240, 130, 38) + puff(200, 105, 44); if (state.bag === 'plastic') d += '<path stroke="#1f56c8" stroke-width="3" fill="none" d="M150 110q14-10 24 4M210 80q14-8 22 6M232 126q12-10 22 2"/>'; if (state.dew === 'dew') for (let k = 0; k < 14; k++) d += `<circle cx="${130 + (k * 53) % 145}" cy="${80 + (k * 37) % 70}" r="4" fill="#8cc6ee"/>`; }
    if (i === 4) { const q = Math.cbrt(state.fed / 100); d = soil + `<path fill="#1d8a63" d="M140 60h120l-18 44h-84zM150 104h100v158H150z"/><circle cx="180" cy="160" r="20" fill="#a4592c"/><circle cx="222" cy="160" r="20" fill="#a4592c"/>` + (state.fed < 100 ? puff(200, 60, 34 * Math.cbrt(1 - state.fed / 100)) : '') + (q ? puff(76, 262 - 44 * q, 48 * q) + `<path fill="#9a8468" d="M${322 - 50 * q} 262q${50 * q} ${-110 * q} ${100 * q} 0z"/>` : ''); }
    if (i === 5) { const h = [150, 112, 76, 52][state.press]; d = soil + `<path fill="#1d8a63" d="M110 20h180v26H110z"/><path stroke="#c9d0d6" stroke-width="9" d="M124 46v216M276 46v216M200 46V${258 - h}"/><path fill="#1d8a63" d="M140 ${250 - h}h120v12H140z"/><path fill="#fffaf0" d="M146 ${262 - h}h108v${h}H146z"/>` + (state.press === 3 ? '<path stroke="#3a3f47" stroke-width="4" d="M164 210v52M188 210v52M212 210v52M236 210v52"/>' : ''); }
    if (i === 6) { d = '<path fill="#e23a76" d="M30 150h60v90H30z"/><path fill="#223a52" d="M36 160h30v28H36z"/><path fill="#a9663a" d="M96 226h270v14H96z"/><circle cx="66" cy="246" r="18" fill="#22201f"/><circle cx="270" cy="246" r="18" fill="#22201f"/><circle cx="320" cy="246" r="18" fill="#22201f"/>'; for (let k = 0; k < Math.ceil(state.bales / 2); k++) d += `<path fill="#fffaf0" stroke="#3a3f47" d="M${312 - (k % 5) * 52} ${196 - Math.floor(k / 5) * 31}h50v29h-50z"/>`; }
    if (i === 7) d = `<path fill="#d9a33c" d="M130 170h140q-10 50-50 56l6 30h-52l6-30q-40-6-50-56z"/>${state.wick ? puff(200, 168, 15) + '<path stroke="#fffaf0" stroke-width="7" d="M200 166v-28"/>' : puff(200, 130, 34)}${state.wick === 2 ? '<path fill="#ffb03a" d="M200 80q26 36 0 60q-26-24 0-60"/>' : ''}`;
    const e = $('#flat'); if (f) { e.style.cssText = `left:${f[0]}px;top:${f[1]}px;width:${f[2]}px;height:${f[3]}px;inset:auto;left:${f[0]}px;top:${f[1]}px`; } e.innerHTML = d;
  }

  try { if (localStorage.getItem('phu-l') === 'mr') { L = 'mr'; html.dataset.l = html.lang = 'mr'; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === 'mr')); } } catch (e) { /* private mode */ }
  words(); measure(); addEventListener('scroll', () => { tick ||= requestAnimationFrame(where); }, { passive: true }); addEventListener('resize', measure); document.fonts?.ready.then(measure); new ResizeObserver(measure).observe($('.panels'));
  const h = parts.findIndex((p) => `#${p.id}` === location.hash); if (h > 0) go(h, 'instant');
})();
