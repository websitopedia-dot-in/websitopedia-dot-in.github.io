/* Rua: where the page is, what is chosen, and every word that changes. scene.js draws it. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement;
  const parts = $$('.panel'), N = parts.length, ids = parts.map((p) => p.id), at = (id) => ids.indexOf(id);
  const state = { land: 'mid', day: 23, form: 'arua', dish: 'basi', rice: 'usuna', tonnes: 5, flip: false }; let L = 'en', chose = false;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // sky far up, sky at the line, water at the line, water close by, ink on the sky, ink on the water
  const COL = {
    field: ['#7db1a8', '#d3e6dc', '#ffdd8c', '#c67f1b', '#0d2925', '#2a1402'],
    land: ['#e7a877', '#fbe6cf', '#b9532c', '#64200f', '#35120a', '#ffeedd'],
    days: ['#7db1a8', '#d3e6dc', '#ffdd8c', '#c67f1b', '#0d2925', '#2a1402'],
    grain: ['#eed9a4', '#fcf4de', '#2a7d7b', '#083339', '#33230a', '#e6faf4'],
    plate: ['#0b1730', '#3a4f7c', '#fbd2ae', '#dd8f68', '#eaf0ff', '#391407'],
    again: ['#e58c4c', '#fddba8', '#6fb573', '#0f4a31', '#3a1606', '#eefbe8'],
    order: ['#7fbfdd', '#e6f4f1', '#4a5798', '#171e49', '#0c2733', '#eef0ff'],
  };
  // turned over, the water is on top, so the inks change places
  const inks = (c) => (state.flip ? [c[5], c[4], c[0]] : [c[4], c[5], c[3]]);
  const DAYSKY = ['#5fa7d4', '#dcf0f4', null, null, '#08283a', null];
  const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
  function colours(id) {
    const c = [...COL[id]];
    if (id === 'days') { const t = Math.max(0, Math.min(1, (state.day - 70) / 50)) ** 1.5, m = Math.max(0, Math.min(1, (state.day - 30) / 25)) * (1 - t); c[0] = mix(mix(c[0], '#6db3cf', m), c[3], t); c[1] = mix(mix(c[1], '#e2f2ea', m), c[2], t); c[4] = mix(c[4], c[5], t); }
    if (id === 'plate' && state.dish === 'saja') DAYSKY.forEach((v, i) => { if (v) c[i] = v; });
    return c;
  }
  const O = (window.RUA = { p: 0, P: 0, drag: 0, N, ids, at, state, colours, line: [], up: [], down: [], ox: [], wide: false });

  /* ---------- the words ---------- */
  const od = (s) => String(s).replace(/\d/g, (d) => '୦୧୨୩୪୫୬୭୮୯'[d]);
  const LAND = {
    high: ['Sahbhagi Dhan: ready in 105 days, 3.5 to 4 tonnes a hectare', 'ସହଭାଗୀ ଧାନ: ୧୦୫ ଦିନରେ ତିଆରି, ହେକ୍ଟର ପିଛା ୩.୫ ରୁ ୪ ଟନ୍'],
    mid: ['Naveen: ready in 115 to 120 days, 4 to 5 tonnes a hectare', 'ନବୀନ: ୧୧୫ ରୁ ୧୨୦ ଦିନରେ ତିଆରି, ହେକ୍ଟର ପିଛା ୪ ରୁ ୫ ଟନ୍'],
    low: ['Swarna Sub1: 143 to 145 days, about 5 tonnes a hectare, and floods don’t kill it easily', 'ସ୍ୱର୍ଣ୍ଣା ସବ୍-୧: ୧୪୩ ରୁ ୧୪୫ ଦିନ, ହେକ୍ଟର ପିଛା ପ୍ରାୟ ୫ ଟନ୍, ବଢ଼ି ପାଣି ସହିପାରେ'],
    scent: ['Nua Kalajeera, for low land: 145 to 150 days, about 3 tonnes, black husk and a sweet smell', 'ନୂଆ କଳାଜୀରା, ଖାଲ ଜମି ପାଇଁ: ୧୪୫ ରୁ ୧୫୦ ଦିନ, ପ୍ରାୟ ୩ ଟନ୍, କଳା ଚୋପା ଓ ମିଠା ବାସ୍ନା'],
  };
  const FORM = {
    arua: ['Dried and milled raw. 100 kg of paddy gives about 67 kg', 'ଶୁଖାଇ ସିଧା କୁଟା। ୧୦୦ କିଲୋ ଧାନରୁ ପ୍ରାୟ ୬୭ କିଲୋ'],
    usuna: ['Soaked, steamed and dried before milling, so it is harder and golden', 'ବତୁରାଇ, ଉଷୁଁଇ, ଶୁଖାଇ କୁଟା। ତେଣୁ ଟାଣ ଓ ହଳଦିଆ'],
    chuda: ['Soaked in hot water, roasted, then pressed flat', 'ଗରମ ପାଣିରେ ବତୁରାଇ, ଭାଜି, ଚେପ୍ଟା କରାଯାଏ'],
    mudhi: ['Usuna rice, puffed on high heat in seconds', 'ଉଷୁନା ଚାଉଳ, ବେଶି ତାତିରେ କ୍ଷଣକରେ ଫୁଟେ'],
  };
  const DISH = {
    saja: ['Saja: fresh rice, water and lemon. No waiting', 'ସଜ: ସଦ୍ୟ ଭାତ, ପାଣି ଓ ଲେମ୍ବୁ। ଅପେକ୍ଷା ନାହିଁ'],
    basi: ['Basi: 8 to 12 hours in water overnight, until it turns a little sour', 'ବାସି: ରାତିସାରା ୮ ରୁ ୧୨ ଘଣ୍ଟା ପାଣିରେ, ଟିକେ ଖଟା ହେବା ଯାଏ'],
    dahi: ['Dahi: soaked overnight, then curd stirred in', 'ଦହି: ରାତିସାରା ପାଣିରେ, ତା’ପରେ ଦହି ମିଶେ'],
    jeera: ['Jeera: soaked overnight, with fried cumin and curry leaves', 'ଜୀରା: ରାତିସାରା ପାଣିରେ, ସାଙ୍ଗରେ ଭଜା ଜୀରା ଓ ଭୃସଙ୍ଗ ପତ୍ର'],
  };
  const RICE = { usuna: ['usuna (parboiled) rice', 'ଉଷୁନା ଚାଉଳ'], arua: ['arua (raw) rice', 'ଅରୁଆ ଚାଉଳ'], paddy: ['paddy, in the husk', 'ଧାନ'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONO = ['ଜାନୁଆରୀ', 'ଫେବୃଆରୀ', 'ମାର୍ଚ୍ଚ', 'ଅପ୍ରେଲ', 'ମଇ', 'ଜୁନ୍', 'ଜୁଲାଇ', 'ଅଗଷ୍ଟ', 'ସେପ୍ଟେମ୍ବର', 'ଅକ୍ଟୋବର', 'ନଭେମ୍ବର', 'ଡିସେମ୍ବର'];
  const bags = () => state.tonnes * 20, acres = () => Math.max(1, Math.round(state.tonnes * (state.rice === 'paddy' ? 0.67 : 1) / 1.996 * 2.471)); O.bags = bags; O.acres = acres;
  function dayWords(d) {
    if (d < 32) return ['Planted out by hand, a few seedlings together', 'ହାତରେ ରୁଆ ସରିଲା, ଏକାଠି ଅଳ୍ପ କେତୋଟି ତଳି'];
    if (d < 55) return ['Every plant is making more shoots', 'ପ୍ରତି ଗଛରୁ ନୂଆ ପିଲ ବାହାରୁଛି'];
    if (d < 82) return ['The ears are forming inside the stems', 'କାଣ୍ଡ ଭିତରେ କେଣ୍ଡା ତିଆରି ହେଉଛି'];
    if (d < 95) return ['The ears are out and in flower', 'କେଣ୍ଡା ବାହାରି ଫୁଲ ଫୁଟୁଛି'];
    if (d < 114) return ['The grain fills, and the ears begin to bow', 'ଦାନା ପୂରୁଛି, କେଣ୍ଡା ନଇଁ ଆସୁଛି'];
    return ['Field and water match. Time to cut', 'କିଆରି ଓ ପାଣି ସମାନ। ଏବେ କାଟିବା ବେଳ'];
  }
  const say = {
    field: () => (state.flip ? ['Now the harvest stands on top', 'ଏବେ ଅମଳ ଉପରେ'] : ['Touch the water, or slide sideways', 'ପାଣିକୁ ଛୁଅଁନ୍ତୁ, କିମ୍ବା କଡ଼କୁ ଘୁଞ୍ଚାନ୍ତୁ']),
    land: () => LAND[state.land], days: () => dayWords(state.day), grain: () => FORM[state.form], plate: () => DISH[state.dish],
    again: () => ['The work begins again in June', 'ଜୁନ୍ ମାସରେ ପୁଣି କାମ ଆରମ୍ଭ'],
    order: () => { const a = acres(); return [`${bags()} sacks, from about ${a} ${a > 1 ? 'acres' : 'acre'}`, `${od(bags())} ବସ୍ତା, ପ୍ରାୟ ${od(a)} ଏକରରୁ`]; },
  };
  const both = ([a, b]) => `<span lang="en">${a}</span><span lang="or">${b}</span>`, put = (e, w) => { if (e && e.dataset.w !== w) { e.dataset.w = w; e.innerHTML = w; } };
  const message = () => { const e = `Namaskar, I would like ${state.tonnes} ${state.tonnes > 1 ? 'tonnes' : 'tonne'} of ${RICE[state.rice][0]}, in ${bags()} sacks of 50 kg. Please tell me the variety, the price and the delivery date.`, o = `ନମସ୍କାର, ମୋର ${od(state.tonnes)} ଟନ୍ ${RICE[state.rice][1]} ଦରକାର, ୫୦ କିଲୋର ${od(bags())} ବସ୍ତାରେ। ଦୟାକରି କିସମ, ଦାମ୍ ଓ ପହଞ୍ଚାଇବା ତାରିଖ ଜଣାନ୍ତୁ।`; return L === 'en' ? e : L === 'or' ? o : `${e}\n\n${o}`; };
  let copied = 0;
  const says = parts.map((p) => $('.say', p)), dots = $('#dots'), next = $('#next'), prev = $('#prev'), flip = $('.flip');
  dots.innerHTML = parts.map((p, i) => `<li><button type="button" data-go="${i}"></button></li>`).join(''); const dot = $$('button', dots);
  function words() {
    parts.forEach((p, i) => { put(says[i], both(say[ids[i]]())); });
    const d = new Date(Date.UTC(2026, 5, 15 + state.day)); put($('#o-day'), both([`${state.day} · ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`, `${od(state.day)} · ${od(d.getUTCDate())} ${MONO[d.getUTCMonth()]}`]));
    const r = $('#r-day'); if (+r.value !== state.day) r.value = state.day; r.style.setProperty('--f', `${(state.day - r.min) / (r.max - r.min) * 100}%`); r.setAttribute('aria-valuetext', `${state.day} days, ${say.days()[0]}`);
    put($('#copy'), both([['Copy this order', 'ଏହି ବରାଦ କପି କରନ୍ତୁ'], ['Copied. Paste it in WhatsApp', 'କପି ହେଲା। ୱାଟସ୍ଆପ୍‌ରେ ପେଷ୍ଟ କରନ୍ତୁ'], ['Copying is blocked here', 'ଏଠାରେ କପି ହେଲା ନାହିଁ']][copied]));
    $$('[data-key]').forEach((s) => $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(state[s.dataset.key]) === b.dataset.v)));
    flip.setAttribute('aria-pressed', state.flip); dot.forEach((b, i) => b.setAttribute('aria-label', `${i + 1}. ${$(`h1 [lang=${L === 'or' ? 'or' : 'en'}], h2 [lang=${L === 'or' ? 'or' : 'en'}]`, parts[i]).textContent}`));
    put(next, both(cur > N - 2 ? ['Visit us', 'ଆସନ୍ତୁ'] : ['Next', 'ଆଗକୁ']) + ' &rarr;'); prev.setAttribute('aria-label', L === 'or' ? 'ପଛକୁ' : 'Back'); paint(); flat();
  }
  function changed(what = 'state') { words(); document.dispatchEvent(new CustomEvent('rua', { detail: what })); wake(); }

  /* ---------- moving along the waterline: one screen of scrolling is one stop sideways ---------- */
  const walk = $('.walk'), stops = $('.stops'), stage = $('#stage'), panels = $('.panels'); let cur = -1, step = 1, W = 1;
  const go = (i, how = 'smooth') => scrollTo({ top: walk.offsetTop + i * step, behavior: calm() ? 'instant' : how });
  const raw = () => (scrollY - walk.offsetTop) / step;
  function paint() { // the ink on the sky and on the water, stop by stop
    parts.forEach((p) => { const [a, b, d] = inks(colours(p.id)); p.style.setProperty('--si', a); p.style.setProperty('--wi', b); p.style.setProperty('--wd', d); });
    const c = colours(ids[Math.max(0, cur)]), [a, b, d] = inks(c); html.style.setProperty('--si', a); html.style.setProperty('--wi', b); html.style.setProperty('--wd', d);
    if (!html.classList.contains('gl-on')) { const y = O.line[Math.max(0, cur)] || 300, q = state.flip ? [c[3], c[2], c[1], c[0]] : c; stage.style.background = `linear-gradient(${q[0]}, ${q[1]} ${y}px, ${q[2]} ${y}px, ${q[3]})`; }
  }
  // called once per picture, so words and field slide as one
  O.step = (dt) => {
    O.p = Math.max(0, Math.min(N - 1, raw())); if (!held) O.drag *= Math.exp(-dt * 9); if (Math.abs(O.drag) < 0.0006 && !held) O.drag = 0;
    const to = Math.max(-0.12, Math.min(N - 0.88, O.p + O.drag)); O.P += (to - O.P) * (calm() ? 1 : 1 - Math.exp(-dt * 13)); if (Math.abs(to - O.P) < 0.0004) O.P = to;
    parts.forEach((e, k) => { const d = k - O.P, on = Math.abs(d) < 0.98; e.style.visibility = on ? 'visible' : 'hidden'; if (on) e.style.transform = `translate3d(${(d * W).toFixed(1)}px,0,0)`; });
    const i = Math.round(O.p), k = Math.min(N - 1, Math.max(0, Math.floor(O.P))), f = Math.max(0, Math.min(1, O.P - k)), ln = (O.line[k] || 0) * (1 - f) + (O.line[Math.min(N - 1, k + 1)] || 0) * f; O.y = ln; flip.style.top = `${ln.toFixed(1)}px`;
    if (i !== cur) { cur = O.cur = i; parts.forEach((e, k2) => { e.classList.toggle('on', k2 === i); e.inert = k2 !== i; }); dot.forEach((b, k2) => (k2 === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); prev.disabled = !i; html.dataset.at = ids[i]; if (state.flip) { state.flip = false; document.dispatchEvent(new CustomEvent('rua', { detail: 'state' })); } words(); }
    return O.P !== to || O.drag !== 0 || held;
  };
  let raf = 0, last = 0; const loop = (t) => { raf = 0; if (html.classList.contains('gl-on')) return; const more = O.step(Math.min(0.05, last ? (t - last) / 1000 : 0.016)); last = more ? t : 0; if (more) raf = requestAnimationFrame(loop); };
  function wake() { if (html.classList.contains('gl-on')) document.dispatchEvent(new CustomEvent('rua', { detail: 'wake' })); else raf ||= requestAnimationFrame(loop); }
  // when the scrolling stops between two stops, finish the move in the direction it was going
  let rest = 0, held = false, touch = false, wait = 0;
  function settle() {
    const p = raw(), end = $('#visit').offsetTop, d = p - rest; if (held || touch || p < 0) return; if (scrollY >= end - 2) { rest = N; return; }
    if (Math.abs(p - Math.round(p)) * step < 2 && p < N - 0.98) { rest = Math.round(p); return; }
    const to = Math.abs(d) < 0.06 ? rest : d > 0 ? Math.ceil(p - 0.06) : Math.floor(p + 0.06); rest = Math.max(0, Math.min(N, to)); if (rest === N) scrollTo({ top: end, behavior: calm() ? 'instant' : 'smooth' }); else go(rest);
  }
  const later = (ms) => { clearTimeout(wait); wait = setTimeout(settle, ms); };
  addEventListener('scroll', () => { wake(); later('onscrollend' in window ? 400 : 160); }, { passive: true }); addEventListener('scrollend', () => later(30));
  addEventListener('touchstart', () => { touch = true; }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, (v) => { if (!v.touches.length) { touch = false; later(160); } }, { passive: true });
  const by = (d) => { const i = cur + d; if (i >= N) $('#visit').scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' }); else if (i >= 0) go(i); };
  // a finger or mouse pulling sideways takes the words and the field along; touching the water makes a ring
  let grab = null;
  const free = (t) => !t.closest?.('button, a, input, label');
  stage.addEventListener('pointerdown', (e) => { if (e.button || !free(e.target)) return; grab = { x: e.clientX, y: e.clientY, on: false }; document.dispatchEvent(new CustomEvent('rua-touch', { detail: [e.clientX, e.clientY, 1] })); });
  addEventListener('pointermove', (e) => { if (!grab) return; const d = e.clientX - grab.x; if (!grab.on && Math.abs(d) > 9 && Math.abs(d) > Math.abs(e.clientY - grab.y)) { grab.on = held = true; grab.x = e.clientX; } else if (grab.on) { O.drag = Math.max(-1, Math.min(1, -d / W)); wake(); } });
  const drop = () => { if (!grab) return; const g = grab; grab = null; held = false; if (g.on) { const d = O.drag; if (Math.abs(d) > 0.12) { const i = Math.max(0, Math.min(N - 1, cur + Math.sign(d))); if (i === N - 1 && cur === i && d > 0) by(1); else if (i !== cur) { rest = i; go(i); } } wake(); } };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  function measure() { // how much sky and how much water the words leave free around the line, stop by stop
    const old = step, at0 = raw(); step = stops.firstElementChild.offsetHeight || innerHeight; if (old > 1 && old !== step && at0 < N - 0.5) go((rest = Math.max(0, Math.round(at0))), 'instant');
    const s = stage.getBoundingClientRect(), base = panels.getBoundingClientRect().top - s.top; W = s.width; const H = step, wide = (O.wide = getComputedStyle(html).getPropertyValue('--wide').trim() === '1'), nav = $('.nav').offsetHeight, bar = $('.bar').offsetHeight;
    const hb = parts.map((p) => { const e = $('.sky', p); return base + e.offsetTop + e.offsetHeight; }), wt = parts.map((p) => base + $('.wat', p).offsetTop);
    if (wide) { const y = Math.round(H * 0.5); html.style.setProperty('--line', `${y}px`); parts.forEach((p, i) => { O.line[i] = y; O.up[i] = y - nav - 8; O.down[i] = H - y - ($('.bar').offsetLeft > W / 3 ? bar : 22); const l = $('.sky', p).offsetLeft + $('.sky', p).offsetWidth; O.ox[i] = (l + W) / 2 - W / 2; O.w = W - l - 20; }); }
    else { const mid = (Math.max(...hb) + Math.min(...wt)) / 2; parts.forEach((p, i) => { const y = Math.round(Math.max(hb[i] + (wt[i] - hb[i]) * 0.36, Math.min(wt[i] - (wt[i] - hb[i]) * 0.36, mid))); O.line[i] = y; O.up[i] = y - hb[i] - 4; O.down[i] = wt[i] - y - 6; O.ox[i] = 0; O.w = W * 0.96; }); }
    O.H = H; O.W = W; paint(); document.dispatchEvent(new CustomEvent('rua', { detail: 'size' })); flat(); wake();
  }

  /* ---------- taps ---------- */
  function lang(l) { L = l; html.dataset.l = l; html.lang = l === 'or' ? 'or' : 'en'; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === l)); try { localStorage.setItem('rua-l', l); } catch (e) { /* private mode */ } }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button, a[data-go]'); if (!b) return;
    if (b.dataset.go) { ev.preventDefault(); rest = +b.dataset.go; go(rest); return; } if (b === next) { by(1); return; } if (b === prev) { by(-1); return; }
    if (b.dataset.lang) { lang(b.dataset.lang); words(); measure(); return; }
    if ('flip' in b.dataset) { state.flip = !state.flip; changed(); measureSoon(); return; }
    const set = b.closest('[data-key]'), v = b.dataset.v;
    if (set) { const k = set.dataset.key; state[k] = isNaN(+v) ? v : +v; if (k === 'rice') chose = true; if (k === 'form' && !chose && RICE[v]) state.rice = v; copied = 0; }
    else if (b.id === 'copy') { const done = (n) => { copied = n; words(); setTimeout(() => { copied = 0; words(); }, 2600); }; (navigator.clipboard ? navigator.clipboard.writeText(message()) : Promise.reject()).then(() => done(1), () => { const t = document.createElement('textarea'); t.value = message(); t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* blocked */ } t.remove(); done(ok ? 1 : 2); }); return; }
    changed(); measureSoon();
  });
  let soon = 0; const measureSoon = () => { cancelAnimationFrame(soon); soon = requestAnimationFrame(measure); };
  $('#r-day').addEventListener('input', (e) => { state.day = +e.target.value; changed('day'); });

  /* ---------- the drawing used when 3D is not available ---------- */
  function flat() {
    if (html.classList.contains('gl-on') || !O.line.length) return; const i = Math.max(0, cur), id = ids[i], y = O.line[i], cx = W / 2 + O.ox[i], u = O.up[i], d = O.down[i];
    const plant = (x, h, a, k = 1, c = '') => { const ripe = a > 0.85, g = c || (ripe ? '#c8922a' : a > 0.6 ? '#6f9a35' : '#4e9a3f'); let s = ''; for (let j = 0; j < 7; j++) { const q = (j - 3) / 3, X = x + q * h * 0.42; s += `<path d="M${x} 0Q${x + q * h * 0.12} ${-k * h * 0.7} ${X} ${-k * h * (1 - Math.abs(q) * 0.3)}" fill="none" stroke="${g}" stroke-width="${Math.max(1.6, h * 0.022)}"/>`; if (a > 0.7) for (let n = 0; n < 6; n++) s += `<ellipse cx="${X + Math.sign(q || 1) * n * h * 0.022}" cy="${-k * h * (1 - Math.abs(q) * 0.3 - n * 0.045)}" rx="${h * 0.013}" ry="${h * 0.03}" fill="${c === '#7a5a2a' ? '#1d1712' : ripe ? '#e0a92f' : '#a9b850'}"/>`; } return s; };
    const row = (h, a, k, n = 5) => Array.from({ length: n }, (_, j) => plant((j - (n - 1) / 2) * h * 0.5, h, a, k)).join('');
    const h = Math.min(u, d) * 0.92; let s = '';
    if (id === 'field') s = row(h * 0.3, 0.2, 1) + row(h, 1, -1); if (id === 'days') s = row(h * Math.min(1, 0.25 + state.day / 120), state.day / 120, 1) + row(h, 1, -1); if (id === 'again') s = `<path d="M${-h * 0.5} 0Q${-h * 0.4} ${-h} 0 ${-h}Q${h * 0.4} ${-h} ${h * 0.5} 0z" fill="#d9ab55"/>` + row(h * 0.35, 0.2, -1);
    if (id === 'land') { const L3 = { high: 0, mid: 1, low: 2, scent: 2 }[state.land]; [0.5, 0.3, 0.1].forEach((q, j) => { s += `<path d="M${(j - 1.5) * h * 0.6} 0v${-q * h}h${h * 0.6}v${q * h}z" fill="${j === L3 ? '#a63d1d' : '#c97a55'}"/><g transform="translate(0 ${-q * h})">${plant((j - 1) * h * 0.6, h * 0.3, 0.4)}</g>`; }); s += plant(0, d * 0.9, 1, -1, state.land === 'scent' ? '#7a5a2a' : ''); }
    if (id === 'grain') { const f = { arua: ['#fffdf5', 0.3], usuna: ['#e2b663', 0.3], chuda: ['#efe6cf', 0.46], mudhi: ['#fff7e4', 0.4] }[state.form]; s = `<ellipse cy="${-u * 0.5}" rx="${u * 0.75}" ry="${u * 0.26}" fill="#d59a35"/><path d="M${-u * 0.7} ${-u * 0.5}Q0 ${-u * 0.66} ${u * 0.72} ${-u * 0.5}" fill="none" stroke="#9c6716" stroke-width="3"/><ellipse cy="${d * 0.5}" rx="${d * 0.7}" ry="${d * f[1] * 0.75}" fill="${f[0]}"/>`; }
    if (id === 'plate') { const b = (k, r, c) => `<path d="M${-r} ${-k * r * 0.62}Q${-r * 0.8} 0 0 0Q${r * 0.8} 0 ${r} ${-k * r * 0.62}z" fill="#b8862f"/><ellipse cy="${-k * r * 0.62}" rx="${r}" ry="${r * 0.2}" fill="${c}"/>`; const r = Math.min(u, d) * 0.95; s = `<path d="M${-r * 0.8} ${-r * 0.62}Q0 ${-r * 1.35} ${r * 0.8} ${-r * 0.62}z" fill="#fff"/>` + b(1, r, '#fff') + b(-1, r, { saja: '#eef3ea', basi: '#e9e6d6', dahi: '#fffdf6', jeera: '#efe3c0' }[state.dish]); }
    if (id === 'order') { const a = acres(), n = Math.ceil(Math.sqrt(a)), z = Math.min(u * 0.9 / n, 56); for (let j = 0; j < a; j++) s += `<rect x="${((j % n) - n / 2) * z * 1.3}" y="${-(Math.floor(j / n) + 1) * z}" width="${z * 1.24}" height="${z * 0.92}" fill="${j % 2 ? '#7fb247' : '#8dbf52'}"/>`; const m = bags(), c = m > 100 ? 25 : m > 20 ? 14 : 7, q = Math.min(W * 0.8, 480) / c, r = Math.min(q * 0.5, d * 0.9 / Math.ceil(m / c)); for (let j = 0; j < m; j++) s += `<rect x="${((j % c) - c / 2) * q}" y="${Math.floor(j / c) * r + 2}" width="${q * 0.94}" height="${r * 0.9}" rx="${r * 0.3}" fill="#d8b98a"/>`; }
    const e = $('#flat'); e.setAttribute('viewBox', `0 0 ${W} ${O.H}`); e.style.height = `${O.H}px`; e.innerHTML = `<g transform="translate(${cx} ${y})${state.flip ? ` rotate(180) scale(${Math.min(1, u / d, d / u)})` : ''}">${s}</g>`;
  }

  try { const l = new URLSearchParams(location.search).get('l') || localStorage.getItem('rua-l'); if (l === 'both' || l === 'or') lang(l); } catch (e) { /* private mode */ }
  words(); measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure); document.fonts?.addEventListener?.('loadingdone', measure); new ResizeObserver(measure).observe(panels);
  addEventListener('keydown', (e) => { if (e.target.matches?.('input') || scrollY > $('#visit').offsetTop - 4) return; if (e.key === 'ArrowRight') by(1); else if (e.key === 'ArrowLeft') by(-1); });
  const link = () => { const h = ids.indexOf(location.hash.slice(1)); if (h >= 0) { go((rest = h), 'instant'); O.P = h; wake(); } }; link(); addEventListener('hashchange', link); addEventListener('load', () => { if (location.hash) link(); });
})();
