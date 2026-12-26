/* Ombi: where the page is, what is chosen, and every word that changes. scene.js draws it. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, N = 7;
  const state = { wheat: 'trimbak', day: 0, gap: 'rava', turns: 0, sift: 0, dish: 'poli', form: 'atta', tonnes: 5 }; let L = 'en', chose = false;
  const T = (a, b) => (L === 'mr' ? b : a), num = (x) => x.toLocaleString('en-IN'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAMES = { trimbak: ['Trimbak', 'त्र्यंबक'], panchavati: ['Panchavati', 'पंचवटी'], tapovan: ['Tapovan', 'तपोवन'], godavari: ['Godavari', 'गोदावरी'], kadava: ['Kadava', 'कादवा'], niphad: ['Niphad station', 'निफाड केंद्र'], chitra: ['Chitra', 'चित्रा'], east: ['East', 'पूर्व'], west: ['West', 'पश्चिम'] };
  const O = (window.OMB = { p: 0, free: [], state, sky: ['#14756c', '#1b7a70', '#0a2130', '#1c5663', '#93452a', '#14756c', '#1b7a70'], name: (k) => T(...NAMES[k]), kg: { flour: () => `${num(1000 - state.sift)} ${T('g', 'ग्रॅम')}`, bran: () => `${state.sift} ${T('g', 'ग्रॅम')}` },
    ground() { O.byHand = true; state.turns += 1; changed(); O.byHand = false; } }); // the visitor turned the stone by hand

  /* ---------- the words ---------- */
  const WHEAT = {
    trimbak: ['Trimbak, 2001: bread wheat, good for rotis. 40 to 45 quintals a hectare with water', 'त्र्यंबक, 2001: पोळीसाठी चांगला. पाण्यावर हेक्टरी 40 ते 45 क्विंटल'],
    panchavati: ['Panchavati, 2002: durum for fields that live on rain. 12 to 14 quintals a hectare', 'पंचवटी, 2002: कोरडवाहू शेतासाठी ड्युरम. हेक्टरी 12 ते 14 क्विंटल'],
    tapovan: ['Tapovan, 2005: bread wheat, excellent for chapatis. 45 to 50 quintals a hectare with water', 'तपोवन, 2005: चपातीसाठी उत्तम. पाण्यावर हेक्टरी 45 ते 50 क्विंटल'],
    godavari: ['Godavari, 2005: durum, excellent for pasta. 48 to 50 quintals a hectare with water', 'गोदावरी, 2005: पास्त्यासाठी उत्तम ड्युरम. पाण्यावर हेक्टरी 48 ते 50 क्विंटल'],
    kadava: ['Kadava, 1995: bread wheat for late sowing. 40 to 42 quintals a hectare', 'कादवा, 1995: उशिरा पेरणीसाठी. हेक्टरी 40 ते 42 क्विंटल'] };
  const DISH = {
    poli: ['atta', 'Poli: whole atta, ground fine. Trimbak and Tapovan suit it', 'पोळी: बारीक दळलेलं पूर्ण पीठ. त्र्यंबक आणि तपोवन चांगले'],
    sheera: ['rava', 'Sheera: rava. A durum like Godavari is preferred for it', 'शिरा: रवा. गोदावरीसारखा ड्युरम गहू पसंत करतात'],
    lapsi: ['lapsi', 'Lapsi: grain that is only cracked, from durum by choice', 'लापशी: फक्त भरडलेला गहू, शक्यतो ड्युरम'],
    shevaya: ['rava', 'Shevaya: fine strands, and durum is preferred for them too', 'शेवया: बारीक तार, आणि यालाही ड्युरम गहूच पसंत'],
    kurdai: ['grain', 'Kurdai: whole grain soaked three days, its starch cooked, pressed and sun-dried', 'कुरडई: गहू तीन दिवस भिजवून, चीक शिजवून, साच्यातून पाडून उन्हात वाळवतात'] };
  const FORM = { grain: ['whole wheat grain', 'गहू', 'Grain', 'गहू'], lapsi: ['wheat lapsi', 'गव्हाची लापशी', 'Lapsi', 'लापशी'], rava: ['wheat rava', 'गव्हाचा रवा', 'Rava', 'रवा'], atta: ['whole wheat atta', 'गव्हाचं पीठ', 'Atta', 'पीठ'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONM = ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'];
  const date = () => { const d = new Date(Date.UTC(2026, 10, 15 + state.day)); return `${d.getUTCDate()} ${T(MON, MONM)[d.getUTCMonth()]}`; }, bags = () => state.tonnes * 20, acres = () => Math.round(state.tonnes / 1.529 * 2.471);
  const say = [
    () => T('Drag the stone sideways to turn it, or just scroll', 'दगड बाजूला ओढून फिरवा, किंवा खाली सरकवा'),
    () => T(...WHEAT[state.wheat]),
    () => { const d = state.day; return d < 4 ? T('Seed goes in, and Chitra has just risen in the east', 'पेरणी झाली, आणि चित्रा नुकतीच पूर्वेला उगवली आहे') : d < 50 ? T('Green and growing. Chitra stands higher every week', 'हिरवंगार वाढतंय. चित्रा दर आठवड्याला वर चढते') : d < 68 ? T('The ears come out', 'ओंब्या बाहेर येतात') : d < 84 ? T('The grain is filling. Chitra is near its highest', 'दाणा भरतोय. चित्रा जवळपास सर्वात उंच') : d < 100 ? T('The field turns gold, and Chitra leans to the west', 'शेत सोनेरी होतंय, चित्रा पश्चिमेकडे झुकते') : T('Ripe. Chitra has crossed to the west', 'गहू पिकला. चित्रा पश्चिमेला पोहोचली'); },
    () => ({ lapsi: T('The grain only cracks: lapsi, in big pieces', 'दाणा फक्त फुटतो: जाडसर लापशी'), rava: T('Small, even grains: this is rava', 'बारीक, एकसारखे कण: हा रवा'), atta: T('Nothing gets through whole: fine atta', 'एकही दाणा अख्खा सुटत नाही: बारीक पीठ') })[state.gap],
    () => (!state.sift ? T('Nothing taken out: all the bran and germ stay in', 'काहीच काढलं नाही: कोंडा आणि अंकुर पिठातच') : state.sift >= 280 ? T('White flour: 720 g left, no bran in it', 'मैदा: 720 ग्रॅम उरला, कोंडा नाही') : T(`${num(1000 - state.sift)} g of flour, ${state.sift} g left in the sieve`, `${num(1000 - state.sift)} ग्रॅम पीठ, ${state.sift} ग्रॅम चाळणीत उरलं`)),
    () => T(DISH[state.dish][1], DISH[state.dish][2]),
    () => T(`${bags()} sacks. That much grain grows on about ${acres()} ${acres() > 1 ? 'acres' : 'acre'} here`, `${bags()} पोती. एवढा गहू इथल्या सुमारे ${acres()} एकरांत येतो`),
  ];
  const parts = $$('.panel'), says = parts.map((p) => $('.say', p)), dots = $('#dots'), next = $('#next'), prev = $('#prev');
  dots.innerHTML = parts.map((p, i) => `<li><button type="button" data-go="${i}"></button></li>`).join(''); const dot = $$('button', dots);
  function words() {
    says.forEach((e, i) => { const w = say[i](); if (e.textContent !== w) e.textContent = w; });
    $('#o-day').textContent = `${state.day} · ${date()}`; $('#o-sift').textContent = `${state.sift} ${T('g', 'ग्रॅम')}`;
    for (const [id, k] of [['#r-day', 'day'], ['#r-sift', 'sift']]) { const r = $(id); if (+r.value !== state[k]) r.value = state[k]; r.style.setProperty('--f', `${state[k] / r.max * 100}%`); }
    const [en, mr] = FORM[state.form]; $('#msg').textContent = T(`Namaste, I would like ${state.tonnes} ${state.tonnes > 1 ? 'tonnes' : 'tonne'} of ${en}, in ${bags()} sacks of 50 kg. Please tell me the price, the wheat used and the delivery date.`, `नमस्कार, मला ${mr} ${state.tonnes} टन हवं आहे, 50 किलोच्या ${bags()} पोत्यांत. कृपया भाव, कोणता गहू आणि पोहोचण्याची तारीख कळवा.`); $('#copy').textContent = T('Copy the message', 'संदेश कॉपी करा');
    $$('[data-key]').forEach((s) => $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(state[s.dataset.key]) === b.dataset.v)));
    dot.forEach((b, i) => b.setAttribute('aria-label', `${i + 1}. ${$(`h1 [lang=${L}], h2 [lang=${L}]`, parts[i]).textContent}`)); next.textContent = O.p > N - 1.5 ? T('Visit us', 'भेटायला या') : T('Next', 'पुढे'); prev.setAttribute('aria-label', T('Back', 'मागे')); flat();
  }
  function changed() { words(); document.dispatchEvent(new CustomEvent('omb')); }

  /* ---------- turning to the next stop ---------- */
  const walk = $('.walk'), stops = $('.stops'), stage = $('#stage'); let cur = -1, tick = 0, step = 1;
  const go = (i, how = 'smooth') => scrollTo({ top: walk.offsetTop + i * step, behavior: calm() ? 'instant' : how });
  function where() {
    tick = 0; const p = Math.max(0, Math.min(N - 1, (scrollY - walk.offsetTop) / step)), i = Math.round(p); O.p = p;
    parts.forEach((e, k) => { const d = Math.abs(p - k); e.style.opacity = d < 0.22 ? 1 : Math.max(0, 1 - (d - 0.22) / 0.24); });
    if (i !== cur) { cur = i; parts.forEach((e, k) => { e.classList.toggle('on', k === i); e.inert = k !== i; }); dot.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); prev.disabled = !i; html.style.setProperty('--headb', `${headB[i] || 200}px`); if (!html.classList.contains('gl-on')) html.style.setProperty('--sky', O.sky[i]); words(); }
    document.dispatchEvent(new CustomEvent('omb', { detail: 'p' }));
  }
  // when the scrolling stops between two stops, finish the turn in the direction it was going
  let rest = 0, held = false, wait = 0;
  function settle() {
    const p = (scrollY - walk.offsetTop) / step, end = $('#visit').offsetTop, d = p - rest; if (held || p < 0) return; if (scrollY >= end - 2) { rest = N; return; }
    if (Math.abs(p - Math.round(p)) * step < 2 && p < N - 0.98) { rest = Math.round(p); return; }
    const to = Math.abs(d) < 0.06 ? rest : d > 0 ? Math.ceil(p - 0.06) : Math.floor(p + 0.06); rest = Math.max(0, Math.min(N, to)); if (rest === N) scrollTo({ top: end, behavior: calm() ? 'instant' : 'smooth' }); else go(rest);
  }
  const later = (ms) => { clearTimeout(wait); wait = setTimeout(settle, ms); };
  addEventListener('scroll', () => later('onscrollend' in window ? 400 : 160), { passive: true }); addEventListener('scrollend', () => later(30));
  addEventListener('touchstart', () => { held = true; }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, (v) => { if (!v.touches.length) { held = false; later(160); } }, { passive: true });
  const visit = () => $('#visit').scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' });
  const by = (d) => { const i = cur + d; if (i >= N) visit(); else if (i >= 0) go(i); };
  document.addEventListener('omb-go', (e) => by(e.detail));
  const headB = [];
  function measure() { stage.scrollTop = 0; // the part of the screen that words and buttons leave free, stop by stop
    const old = step, at0 = (scrollY - walk.offsetTop) / old; step = stops.firstElementChild.offsetHeight || innerHeight; if (old > 1 && old !== step && at0 < N - 0.5) go(rest = Math.max(0, Math.round(at0)), 'instant'); const s = stage.getBoundingClientRect(), W = s.width;
    parts.forEach((p, i) => { const h = $('.head', p).getBoundingClientRect(), d = $('.dock', p).getBoundingClientRect(), side = d.right < W * 0.75, top = $('.nav').getBoundingClientRect().bottom - s.top; headB[i] = h.bottom - s.top; O.free[i] = side ? [d.right + 10, top - 6, W - d.right - 24, step - top - 4] : [6, h.bottom - s.top + 6, W - 12, d.top - h.bottom - 8]; });
    if (cur >= 0) html.style.setProperty('--headb', `${headB[cur]}px`); document.dispatchEvent(new CustomEvent('omb', { detail: 'free' })); where(); flat();
  }

  /* ---------- taps ---------- */
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button, a[data-go]'); if (!b) return;
    if (b.dataset.go) { ev.preventDefault(); go(+b.dataset.go); return; } if (b === next) { by(1); return; } if (b === prev) { by(-1); return; }
    if (b.dataset.lang) { L = b.dataset.lang; html.dataset.l = html.lang = L; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === L)); try { localStorage.setItem('omb-l', L); } catch (e) { /* private mode */ } words(); measure(); return; }
    const set = b.closest('[data-key]'), v = b.dataset.v;
    if (set) { const k = set.dataset.key; state[k] = isNaN(+v) ? v : +v; if (k === 'form') chose = true; if (k === 'dish' && !chose) state.form = DISH[v][0]; } // the order starts with what the dish needs
    else if (b.id === 'b-turn') state.turns += 1;
    else if (b.id === 'copy') { const done = () => { b.textContent = T('Copied', 'कॉपी झाला'); setTimeout(words, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText($('#msg').textContent) : Promise.reject()).then(done, () => { const r = document.createRange(); r.selectNodeContents($('#msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = T('Selected. Now copy it', 'निवडला. आता कॉपी करा'); setTimeout(words, 2600); }); return; }
    changed();
  });
  for (const [id, k] of [['#r-day', 'day'], ['#r-sift', 'sift']]) $(id).addEventListener('input', (e) => { state[k] = +e.target.value; O.sliding = true; changed(); O.sliding = false; });

  /* ---------- the drawing used when 3D is not available ---------- */
  function flat() {
    if (html.classList.contains('gl-on')) return; const i = Math.max(0, cur), f = O.free[i], stone = '<path fill="#181b20" d="M-200 250q400-34 800 0v400h-800z"/><path fill="none" stroke="#5b6470" stroke-width="3" stroke-dasharray="3 9" d="M-60 262q260-22 520 0"/>';
    const ear = (x, y, s, c = '#e9b04a') => { let d = `<g transform="translate(${x} ${y}) scale(${s})"><path stroke="#c98f35" stroke-width="4" d="M0 0v-150"/>`; for (let k = 0; k < 6; k++) { const q = -34 - k * 20; d += `<path fill="${c}" d="M0 ${q}c-20-2-24-14-24-28c16 3 24 12 24 28zM0 ${q}c20-2 24-14 24-28c-16 3-24 12-24 28z"/><path stroke="${c}" stroke-width="1.4" d="M-22 ${q - 26}l-16-40M22 ${q - 26}l16-40"/>`; } return `${d}<path fill="${c}" d="M0-146c-9-12-9-20 0-32c9 12 9 20 0 32z"/></g>`; };
    const pile = (x, w, h, c) => `<path fill="${c}" d="M${x - w} 253C${x - w * 0.5} ${253 - h * 1.35} ${x + w * 0.5} ${253 - h * 1.35} ${x + w} 253z"/>`; let d = stone;
    if (i === 0) d += ear(200, 250, 1.25);
    if (i === 1) { const at = { trimbak: 60, panchavati: 160, tapovan: 205, godavari: 265, kadava: 240 }[state.wheat], c = { panchavati: '#c77f33', godavari: '#dd9c38', kadava: '#d39a48' }[state.wheat]; d += `<path fill="#5f8f3c" d="M20 250V170l40-26h46l18 40l60 26h196v40z"/><path fill="none" stroke="#4fb4d8" stroke-width="8" d="M60 214q60 24 120 8t200 10"/>${ear(at, 214, 0.95, c)}`; }
    if (i === 2) { const t = state.day / 105, h = 14 + 86 * Math.min(1, state.day / 62), c = state.day > 85 ? '#e3ac45' : '#7fb545', a = 0.18 + t * 2.1; for (let k = 0; k < 16; k++) { const x = 95 + k * 14; d += `<path stroke="${c}" stroke-width="4" d="M${x} 252v-${h}"/>${state.day > 54 ? `<ellipse cx="${x}" cy="${250 - h}" rx="5" ry="14" fill="${c}"/>` : ''}`; } const sx = 200 - Math.cos(a) * 180, sy = 235 - Math.sin(a) * 205; d += `<path fill="none" stroke="#f2b544" stroke-width="2" stroke-dasharray="2 8" d="M20 235a180 205 0 0 1 360 0"/><path fill="#eaf2ff" d="M${sx} ${sy - 15}l4 11l11 4l-11 4l-4 11l-4-11l-11-4l11-4z"/>`; }
    if (i === 3) { const gp = { lapsi: 22, rava: 12, atta: 4 }[state.gap], c = { lapsi: '#c98f3f', rava: '#eccb80', atta: '#f3e6cc' }[state.gap], n = { lapsi: 14, rava: 40, atta: 0 }[state.gap]; d += pile(200, 190, 24, c) + `<path fill="#4a505a" d="M80 ${246 - gp}v-74q120-18 240 0v74q-120 14-240 0z"/><path fill="#a5642f" d="M268 ${170 - gp}v-70h16v72z"/><ellipse cx="200" cy="${166 - gp}" rx="30" ry="8" fill="#e2a545"/>`; for (let k = 0; k < n; k++) d += `<circle cx="${30 + (k * 97) % 340}" cy="${244 + (k * 7) % 12}" r="${n < 20 ? 6 : 3}" fill="${c}" stroke="#0003"/>`; }
    if (i === 4) { const q = state.sift / 280; d += `<path fill="#c8703c" d="M50 238h210l-14 18H64zM296 242h84l-8 14h-68z"/>${pile(155, 86, 74 - q * 16, q > 0.9 ? '#fffaf0' : q > 0.4 ? '#efdfc0' : '#dcbd8f')}${q ? pile(338, 34 * Math.cbrt(q), 34 * Math.cbrt(q), '#a8662d') : ''}<path fill="#b87a3c" d="M60 84h190v34H60z"/><path stroke="#dfe4ea" stroke-width="3" stroke-dasharray="4 4" d="M62 120h186"/>`; }
    if (i === 5) { const k = state.dish; d += '<path fill="#c8703c" d="M60 226h280q-14 30-60 30H120q-46 0-60-30z"/>'; if (k === 'poli') for (let j = 0; j < 6; j++) d += `<ellipse cx="200" cy="${222 - j * 9}" rx="104" ry="15" fill="${j % 2 ? '#e9c88c' : '#d9af6c'}"/>`; if (k === 'sheera') d += '<path fill="#d8dbe0" d="M110 176h180q-10 52-50 54h-80q-40-2-50-54z"/><path fill="#efbd55" d="M118 178q82-90 164 0z"/>'; if (k === 'lapsi') d += '<path fill="#b8602f" d="M110 170h180q-10 58-50 60h-80q-40-2-50-60z"/><ellipse cx="200" cy="172" rx="86" ry="14" fill="#dba055"/>'; if (k === 'shevaya') for (let j = 0; j < 15; j++) d += `<ellipse cx="${200 + ((j * 37) % 50) - 25}" cy="${214 - (j % 5) * 7}" rx="${50 + (j * 13) % 48}" ry="13" fill="none" stroke="#eec274" stroke-width="2.4"/>`; if (k === 'kurdai') for (let j = 0; j < 13; j++) d += `<ellipse cx="${200 + ((j * 29) % 40) - 20}" cy="${216 - (j % 4) * 11}" rx="${32 + (j * 17) % 66}" ry="15" fill="none" stroke="#fff4dc" stroke-width="5"/>`; }
    if (i === 6) { const [a, b] = { grain: ['#d2a566', '#3f8f7e'], lapsi: ['#d8b27a', '#8a4a22'], rava: ['#ecd6a4', '#d8912a'], atta: ['#f3ead6', '#c23b22'] }[state.form], [cx, cy] = { 1: [4, 1], 5: [5, 4], 10: [8, 5], 20: [8, 10] }[state.tonnes]; for (let y = 0; y < cy; y++) for (let x = 0; x < cx; x++) { const X = 200 + (x - cx / 2) * 40, Y = 234 - y * 19; d += `<rect x="${X}" y="${Y}" width="38" height="18" rx="6" fill="${a}" stroke="#0004"/><path fill="${b}" d="M${X + 16} ${Y}h5v18h-5z"/>`; } }
    const e = $('#flat'); if (f) { e.style.cssText = `inset:auto;left:${f[0]}px;top:${f[1]}px;width:${f[2]}px;height:${f[3]}px;overflow:visible`; } e.innerHTML = d;
  }

  // the half stone behind "visit": rows of chisel pecks
  { let d = '<circle r="100" fill="#ebe1cc"/>'; for (let r = 16; r < 98; r += 6.8) d += `<circle r="${r}" fill="none" stroke="#d3c6ab" stroke-width="1.7" stroke-linecap="round" stroke-dasharray=".1 ${4.2 + (r % 3) * 0.2}"/>`; $('.slab').innerHTML = `${d}<circle r="9" fill="#f8f1e2"/>`; }

  try { if (localStorage.getItem('omb-l') === 'mr') { L = 'mr'; html.dataset.l = html.lang = 'mr'; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === 'mr')); } } catch (e) { /* private mode */ }
  words(); measure(); addEventListener('scroll', () => { tick ||= requestAnimationFrame(where); }, { passive: true }); addEventListener('resize', measure); document.fonts?.ready.then(measure); document.fonts?.addEventListener?.('loadingdone', measure); new ResizeObserver(measure).observe($('.panels'));
  addEventListener('keydown', (e) => { if (e.target.matches?.('input') || cur < 0 || scrollY > $('#visit').offsetTop - 4) return; if (e.key === 'ArrowRight') by(1); else if (e.key === 'ArrowLeft') by(-1); });
  const link = () => { const h = parts.findIndex((p) => `#${p.id}` === location.hash); if (h >= 0) go(rest = h, 'instant'); }; link(); addEventListener('hashchange', link);
})();
