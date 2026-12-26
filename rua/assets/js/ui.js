/* Rua, seen from above: where you are on the land, what is chosen, and every word that changes. scene.js draws it. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, sheet = $('#sheet'), map = $('#map');
  const cards = $$('.card'), ids = cards.map((c) => c.id), state = { place: 'home', land: '', day: 62, form: '', dish: '', rice: 'usuna', tonnes: 5 }; let L = 'en', chose = false, copied = 0;
  // where each place lies: middle x, z, and how much land to show around it [wide, deep]
  const PLACES = { home: [0, 0.95, 16, 6.8], rices: [-4.8, -11.85, 9.6, 13.4], season: [0, -1, 24, 26], heaps: [4.2, -10.4, 8.2, 8.4], kitchen: [-4.75, 11.7, 6.2, 6], order: [4.1, 10.9, 10, 11], visit: [-0.8, 21.2, 13, 9] };
  const CLOSE = { land: { high: [-4.8, -16.9, 8.6, 4], mid: [-4.8, -13.65, 8.6, 4], low: [-4.8, -10.3, 8.6, 4], scent: [-4.8, -6.9, 8.6, 4] }, form: { arua: [2.6, -12, 2.7, 2.7], usuna: [5.9, -12, 2.7, 2.7], chuda: [2.6, -8.8, 2.7, 2.7], mudhi: [5.9, -8.8, 2.7, 2.7] }, dish: { saja: [-6.1, 10.4, 1.9, 1.9], basi: [-3.4, 10.4, 1.9, 1.9], dahi: [-6.1, 13.1, 1.9, 1.9], jeera: [-3.4, 13.1, 1.9, 1.9] } }, KEY = { rices: 'land', heaps: 'form', kitchen: 'dish' };
  const O = (window.RUA = { state, POLE: { rices: [-4.8, -6.3], heaps: [4.2, -6.6], kitchen: [-4.75, 8.6], order: [4.2, 9.4], visit: [-0.8, 19.6] }, PLACES, CLOSE, KEY, free: [0, 0, 1, 1], lang: 'en', od: null });

  /* ---------- the words ---------- */
  const od = (s) => String(s).replace(/\d/g, (d) => '୦୧୨୩୪୫୬୭୮୯'[d]); O.od = od;
  const LANDS = {
    high: ['Sahbhagi Dhan: ready in 105 days, 3.5 to 4 tonnes a hectare', 'ସହଭାଗୀ ଧାନ: ୧୦୫ ଦିନରେ ତିଆରି, ହେକ୍ଟର ପିଛା ୩.୫ ରୁ ୪ ଟନ୍'],
    mid: ['Naveen: ready in 115 to 120 days, 4 to 5 tonnes a hectare', 'ନବୀନ: ୧୧୫ ରୁ ୧୨୦ ଦିନରେ ତିଆରି, ହେକ୍ଟର ପିଛା ୪ ରୁ ୫ ଟନ୍'],
    low: ['Swarna Sub1: 143 to 145 days, about 5 tonnes a hectare, and floods don’t kill it easily', 'ସ୍ୱର୍ଣ୍ଣା ସବ୍-୧: ୧୪୩ ରୁ ୧୪୫ ଦିନ, ହେକ୍ଟର ପିଛା ପ୍ରାୟ ୫ ଟନ୍, ବଢ଼ି ପାଣି ସହିପାରେ'],
    scent: ['Nua Kalajeera, for low land: 145 to 150 days, about 3 tonnes, black husk and a sweet smell', 'ନୂଆ କଳାଜୀରା, ଖାଲ ଜମି ପାଇଁ: ୧୪୫ ରୁ ୧୫୦ ଦିନ, ପ୍ରାୟ ୩ ଟନ୍, କଳା ଚୋପା ଓ ମିଠା ବାସ୍ନା'], '': ['Pick a field', 'ଗୋଟିଏ କିଆରି ବାଛନ୍ତୁ'] };
  const FORM = {
    arua: ['Dried and milled raw. 100 kg of paddy gives about 67 kg', 'ଶୁଖାଇ ସିଧା କୁଟା। ୧୦୦ କିଲୋ ଧାନରୁ ପ୍ରାୟ ୬୭ କିଲୋ'],
    usuna: ['Soaked, steamed and dried before milling, so it is harder and golden', 'ବତୁରାଇ, ଉଷୁଁଇ, ଶୁଖାଇ କୁଟା। ତେଣୁ ଟାଣ ଓ ହଳଦିଆ'],
    chuda: ['Soaked in hot water, roasted, then pressed flat', 'ଗରମ ପାଣିରେ ବତୁରାଇ, ଭାଜି, ଚେପ୍ଟା କରାଯାଏ'],
    mudhi: ['Usuna rice, puffed on high heat in seconds', 'ଉଷୁନା ଚାଉଳ, ବେଶି ତାତିରେ କ୍ଷଣକରେ ଫୁଟେ'], '': ['Two kinds of rice, and two ready to eat', 'ଦୁଇ ପ୍ରକାର ଚାଉଳ, ଦୁଇଟି ସିଧା ଖାଇବା ପାଇଁ'] };
  const DISH = {
    saja: ['Saja: fresh rice, water and lemon. No waiting', 'ସଜ: ସଦ୍ୟ ଭାତ, ପାଣି ଓ ଲେମ୍ବୁ। ଅପେକ୍ଷା ନାହିଁ'],
    basi: ['Basi: 8 to 12 hours in water overnight, until it turns a little sour', 'ବାସି: ରାତିସାରା ୮ ରୁ ୧୨ ଘଣ୍ଟା ପାଣିରେ, ଟିକେ ଖଟା ହେବା ଯାଏ'],
    dahi: ['Dahi: soaked overnight, then curd stirred in', 'ଦହି: ରାତିସାରା ପାଣିରେ, ତା’ପରେ ଦହି ମିଶେ'],
    jeera: ['Jeera: soaked overnight, with fried cumin and curry leaves', 'ଜୀରା: ରାତିସାରା ପାଣିରେ, ସାଙ୍ଗରେ ଭଜା ଜୀରା ଓ ଭୃସଙ୍ଗ ପତ୍ର'], '': ['Pick a bowl', 'ଗୋଟିଏ କଂସା ବାଛନ୍ତୁ'] };
  const RICE = { usuna: ['usuna (parboiled) rice', 'ଉଷୁନା ଚାଉଳ'], arua: ['arua (raw) rice', 'ଅରୁଆ ଚାଉଳ'], paddy: ['paddy, in the husk', 'ଧାନ'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONO = ['ଜାନୁଆରୀ', 'ଫେବୃଆରୀ', 'ମାର୍ଚ୍ଚ', 'ଅପ୍ରେଲ', 'ମଇ', 'ଜୁନ୍', 'ଜୁଲାଇ', 'ଅଗଷ୍ଟ', 'ସେପ୍ଟେମ୍ବର', 'ଅକ୍ଟୋବର', 'ନଭେମ୍ବର', 'ଡିସେମ୍ବର'];
  const bags = () => state.tonnes * 20, acres = () => Math.max(1, Math.round(state.tonnes * (state.rice === 'paddy' ? 0.67 : 1) / 1.996 * 2.471)); O.bags = bags; O.acres = acres;
  // the day the land shows: at the four rices it is 1 October, elsewhere the slider's day
  O.day = () => (state.place === 'rices' ? 108 : state.place === 'season' || state.place === 'home' ? state.day : Math.min(state.day, 84));
  function dayWords(d) {
    if (d < 32) return ['Planted out by hand. The fields are still mostly water', 'ହାତରେ ରୁଆ ସରିଲା। କିଆରିରେ ଏବେ ବେଶି ପାଣି'];
    if (d < 55) return ['Every plant makes more shoots, and green covers the water', 'ପ୍ରତି ଗଛରୁ ନୂଆ ପିଲ ବାହାରୁଛି, ପାଣି ଉପରେ ସବୁଜ ଛାଉଛି'];
    if (d < 82) return ['The ears are forming inside the stems', 'କାଣ୍ଡ ଭିତରେ କେଣ୍ଡା ତିଆରି ହେଉଛି'];
    if (d < 95) return ['The ears are out and in flower', 'କେଣ୍ଡା ବାହାରି ଫୁଲ ଫୁଟୁଛି'];
    if (d < 114) return ['The grain fills, and field after field turns', 'ଦାନା ପୂରୁଛି, ଗୋଟି ଗୋଟି କିଆରି ରଙ୍ଗ ବଦଳାଉଛି'];
    return ['Ripe from end to end. Time to cut', 'ଏମୁଣ୍ଡରୁ ସେମୁଣ୍ଡ ପାଚିଲା। ଏବେ କାଟିବା ବେଳ'];
  }
  const say = { rices: () => LANDS[state.land], season: () => dayWords(state.day), heaps: () => FORM[state.form], kitchen: () => DISH[state.dish], order: () => { const a = acres(); return [`${bags()} sacks, from about ${a} ${a > 1 ? 'acres' : 'acre'}`, `${od(bags())} ବସ୍ତା, ପ୍ରାୟ ${od(a)} ଏକରରୁ`]; } };
  const both = ([a, b]) => `<span lang="en">${a}</span><span lang="or">${b}</span>`, put = (e, w) => { if (e && e.dataset.w !== w) { e.dataset.w = w; e.innerHTML = w; } };
  const message = () => { const e = `Namaskar, I would like ${state.tonnes} ${state.tonnes > 1 ? 'tonnes' : 'tonne'} of ${RICE[state.rice][0]}, in ${bags()} sacks of 50 kg. Please tell me the variety, the price and the delivery date.`, o = `ନମସ୍କାର, ମୋର ${od(state.tonnes)} ଟନ୍ ${RICE[state.rice][1]} ଦରକାର, ୫୦ କିଲୋର ${od(bags())} ବସ୍ତାରେ। ଦୟାକରି କିସମ, ଦାମ୍ ଓ ପହଞ୍ଚାଇବା ତାରିଖ ଜଣାନ୍ତୁ।`; return L === 'en' ? e : L === 'or' ? o : `${e}\n\n${o}`; };
  const names = Object.fromEntries($$('#home .go button').map((b) => [b.dataset.go, b.innerHTML]));
  function words() {
    for (const c of cards) if (say[c.id]) put($('.say', c), both(say[c.id]()));
    const d = new Date(Date.UTC(2026, 5, 15 + state.day)); put($('#o-day'), both([`${state.day} · ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`, `${od(state.day)} · ${od(d.getUTCDate())} ${MONO[d.getUTCMonth()]}`])); $('#r-day').value = state.day; $('#r-day').setAttribute('aria-valuetext', `${state.day} days, ${dayWords(state.day)[0]}`);
    put($('#copy'), both([['Copy this order', 'ଏହି ବରାଦ କପି କରନ୍ତୁ'], ['Copied. Paste it in WhatsApp', 'କପି ହେଲା। ୱାଟସ୍ଆପ୍‌ରେ ପେଷ୍ଟ କରନ୍ତୁ'], ['Copying is blocked here', 'ଏଠାରେ କପି ହେଲା ନାହିଁ']][copied]));
    $$('[data-key]').forEach((s) => $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(state[s.dataset.key]) === b.dataset.v)));
    const n = ids[(ids.indexOf(state.place) + 1) % ids.length]; $('#next').dataset.go = n; put($('#next'), n === 'home' ? '' : names[n].replace(/<\/span>/g, ' &rarr;</span>'));
  }

  /* ---------- going to a place ---------- */
  function go(id, focus) {
    if (!PLACES[id]) id = 'home'; state.place = id; const k = KEY[id]; if (k) state[k] = ''; copied = 0;
    cards.forEach((c) => { c.hidden = c.id !== id; }); html.classList.toggle('at-home', id === 'home'); sheet.scrollTop = 0; words(); measure(); tell('go'); if (focus) $(`#h-${id}`).focus({ preventScroll: true });
    try { history.replaceState(null, '', id === 'home' ? location.pathname + location.search : `#${id}`); } catch (e) { /* framed */ }
  }
  function pick(k, v) { state[k] = isNaN(+v) || v === '' ? v : +v; if (k === 'rice') chose = true; if (k === 'form' && !chose && RICE[v]) state.rice = v; copied = 0; words(); measure(); tell('pick'); }
  O.go = go; O.pick = pick;
  const tell = (d) => { document.dispatchEvent(new CustomEvent('rua', { detail: d })); flat(); };
  // the part of the screen that the paper leaves free
  function measure() { const r = sheet.getBoundingClientRect(), W = innerWidth, H = map.clientHeight, side = r.left > W * 0.3, top = $('.back').getBoundingClientRect().bottom + 4; O.side = side; O.free = side ? [0, r.width > W * 0.4 ? top : 0, r.left, H] : [0, top, W, r.top]; O.W = W; O.H = H; }
  O.measure = measure;
  function lang(l) { L = O.lang = l; html.dataset.l = l; html.lang = l === 'or' ? 'or' : 'en'; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === l)); try { localStorage.setItem('rua-l', l); } catch (e) { /* private mode */ } }

  const flags = $('#flags'); O.flags = {}; for (const id of ids) if (names[id] && id !== 'season') { const b = document.createElement('button'); b.type = 'button'; b.className = 'flag'; b.dataset.go = id; b.innerHTML = names[id]; b.tabIndex = -1; flags.append(b); O.flags[id] = b; }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return; if (b.dataset.go) { go(b.dataset.go, true); return; } if (b.dataset.lang) { lang(b.dataset.lang); words(); measure(); tell('lang'); return; }
    const set = b.closest('[data-key]'); if (set) { pick(set.dataset.key, b.dataset.v); return; }
    if (b.id === 'copy') { const done = (n) => { copied = n; words(); setTimeout(() => { copied = 0; words(); }, 2600); }; (navigator.clipboard ? navigator.clipboard.writeText(message()) : Promise.reject()).then(() => done(1), () => { const t = document.createElement('textarea'); t.value = message(); t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* blocked */ } t.remove(); done(ok ? 1 : 2); }); }
  });
  $('#r-day').addEventListener('input', (e) => { state.day = +e.target.value; words(); tell('day'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.place !== 'home') go('home', true); });

  /* ---------- the flat map used when 3D is not available ---------- */
  const cv = $('#flat'), M = window.LAND; let cam = null, held = null;
  const COL = (p) => { const d = p.days ? O.day() / p.days * 120 : O.day() + p.off, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t))), g = mix([168, 196, 196], [70 + p.tint * 40, 140 + p.tint * 24, 48], (d - 24) / 34); return `rgb(${mix(g, [226, 168 + p.tint * 20, 52], (d - 90) / 24).map(Math.round)})`; };
  function flat() {
    if (html.classList.contains('gl-on') || !M) return; const [l, t, r, b] = O.free, k = KEY[state.place], v = (k && CLOSE[k][state[k]]) || PLACES[state.place]; if (!cam || !held) { const s = Math.min((r - l) / v[2], (b - t) / v[3]); cam = { x: v[0], z: v[1], s }; } const q = devicePixelRatio || 1; cv.width = O.W * q; cv.height = O.H * q; const c = cv.getContext('2d'); c.scale(q, q); c.fillStyle = '#47702c'; c.fillRect(0, 0, O.W, O.H); c.translate((l + r) / 2, (t + b) / 2); c.scale(cam.s, cam.s); c.translate(-cam.x, -cam.z);
    const n = state.place === 'order' ? acres() : 0, poly = (p) => { c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(...M.point(p, i / 8, 0)); for (let i = 8; i >= 0; i--) c.lineTo(...M.point(p, i / 8, 1)); c.closePath(); };
    for (const p of M.plots) { poly(p); c.fillStyle = p.kind === 'yard' ? '#b9714a' : COL(p); c.fill(); c.lineWidth = 0.14; c.strokeStyle = '#3f6a2a'; c.stroke(); } for (const p of M.acres) if (p.acre < n) { poly(p); c.lineWidth = 0.2; c.strokeStyle = '#fff'; c.stroke(); }
    c.fillStyle = '#2c1230'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = L === 'en' ? 'RUA' : L === 'or' ? 'ରୁଆ' : 'RUA ରୁଆ'; c.font = `${L === 'both' ? 2.9 : 4.6}px "Dela Gothic One", "Baloo Bhaina 2", sans-serif`; c.fillText(w, 0, 0.95);
    const disc = (x, z, R2, f, s) => { c.beginPath(); c.arc(x, z, R2, 0, 7); c.fillStyle = f; c.fill(); if (s) { c.lineWidth = 0.12; c.strokeStyle = s; c.stroke(); } }; for (const [k2, f] of Object.entries({ arua: '#fffdf6', usuna: '#e6b45c', chuda: '#ece0c4', mudhi: '#fff4dc' })) disc(CLOSE.form[k2][0], CLOSE.form[k2][1], 1.35, f, '#8a4a2a'); for (const [k2, f] of Object.entries({ saja: '#f4f6ee', basi: '#ebe4cd', dahi: '#fffefa', jeera: '#ecd9a8' })) disc(CLOSE.dish[k2][0], CLOSE.dish[k2][1], 0.8, f, '#c08a30');
    const m = Math.min(40, Math.ceil(bags() / 10)); for (let i = 0; i < m; i++) { c.fillStyle = '#dcbd8c'; c.fillRect(1.6 + (i % 8) * 0.62, 8.6 + Math.floor(i / 8) * 0.8, 0.54, 0.7); }
    for (const [id, e] of Object.entries(O.flags)) { const P = O.POLE[id], x = (P[0] - cam.x) * cam.s + (l + r) / 2, y = (P[1] - cam.z) * cam.s + (t + b) / 2; e.hidden = !(state.place === 'home' || state.place === 'season') || x < 30 || y < t + 40 || y > b - 6 || x > r - 30; e.style.transform = `translate(${x}px,${y}px) translate(-50%,-150%)`; }
  }
  cv.addEventListener('pointerdown', (e) => { held = { x: e.clientX, y: e.clientY }; cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (!held || !cam) return; cam.x -= (e.clientX - held.x) / cam.s; cam.z -= (e.clientY - held.y) / cam.s; held = { x: e.clientX, y: e.clientY }; flat(); }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { held = null; });

  try { const l = new URLSearchParams(location.search).get('l') || localStorage.getItem('rua-l'); if (l === 'both' || l === 'or') lang(l); } catch (e) { /* private mode */ }
  addEventListener('resize', () => { measure(); tell('size'); }); document.fonts?.ready.then(() => { measure(); tell('size'); }); addEventListener('hashchange', () => { const h = location.hash.slice(1); if (PLACES[h] && h !== state.place) go(h); });
  go(location.hash.slice(1) || 'home');
})();
