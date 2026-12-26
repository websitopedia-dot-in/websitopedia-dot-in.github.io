/* Bhurbhuri: the page's state, words and sums. scene.js draws whatever is in BHU.state. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement;
  // root: [least, most] in metres; y: kg per hectare, Mandla district 2008-09; sow: rain-fed weeks from the district plan
  const crops = {
    wheat: { en: 'Wheat', hi: 'गेहूँ', root: [1, 1.5], h: 0.92, y: 929, sow: ['third week of October to second week of November', 'अक्टूबर के तीसरे से नवंबर के दूसरे हफ़्ते तक'] },
    chickpea: { en: 'Chickpea', hi: 'चना', root: [0.6, 1], h: 0.45, y: 628, sow: ['second week of October to second week of November', 'अक्टूबर के दूसरे से नवंबर के दूसरे हफ़्ते तक'] },
    lentil: { en: 'Lentil', hi: 'मसूर', root: [0.6, 0.8], h: 0.36, y: 408, sow: ['second week of October to first week of November', 'अक्टूबर के दूसरे से नवंबर के पहले हफ़्ते तक'] },
    mustard: { en: 'Mustard', hi: 'सरसों', root: [1, 1.5], h: 1.3, y: 828, sow: ['second to fourth week of October', 'अक्टूबर के दूसरे से चौथे हफ़्ते तक'] },
    linseed: { en: 'Linseed', hi: 'अलसी', root: [1, 1.5], h: 0.66, y: 346, sow: ['early winter, after the rain crop', 'जाड़े की शुरुआत में, खरीफ़ के बाद'] },
    kodo: { en: 'Kodo', hi: 'कोदो', root: [0.35], h: 0.62, y: 233, sow: ['second to fourth week of June', 'जून के दूसरे से चौथे हफ़्ते तक'] },
    paddy: { en: 'Paddy', hi: 'धान', root: [0.5, 1], h: 0.95, y: 696, sow: ['second week of June to second week of July', 'जून के दूसरे से जुलाई के दूसरे हफ़्ते तक'] },
    maize: { en: 'Maize', hi: 'मक्का', root: [1, 1.7], h: 1.85, y: 1179, sow: ['second to fourth week of June', 'जून के दूसरे से चौथे हफ़्ते तक'] },
  };
  const mix = ['dung', 'urine', 'jaggery', 'flour', 'soil', 'water'];
  const mixW = { dung: ['Cow dung', 'गोबर', '10 kg', '10 किलो'], urine: ['Cow urine', 'गोमूत्र', '10 litres', '10 लीटर'], jaggery: ['Jaggery', 'गुड़', '2 kg', '2 किलो'], flour: ['Gram flour', 'बेसन', '2 kg', '2 किलो'], soil: ['Bund soil', 'मेड़ की मिट्टी', 'a handful', 'एक मुट्ठी'], water: ['Water', 'पानी', '200 litres', '200 लीटर'] };
  const state = { view: 'hero', crop: 'wheat', field: 'deep', pair: 'chickpea', cover: 'bare', sky: 'rain', drum: {}, poured: false, order: { crop: 'wheat', tonnes: 2 }, drop: { k: '', n: 0 } };
  let L = 'en'; const T = (a, b) => (L === 'hi' ? b : a), name = (k) => crops[k][L];
  const metres = (d) => (d < 0.995 ? `${Math.round(d * 100)} ${T('cm', 'सेमी')}` : `${+d.toFixed(1)} ${T('m', 'मी')}`);
  const acres = () => Math.ceil(state.order.tonnes / (crops[state.order.crop].y * 0.4047 / 1000));
  const BHU = (window.BHU = { state, crops, mix, metres, acres, words: { wet: () => T('wet to here', 'यहाँ तक गीली') } });
  const range = (r) => (r.length > 1 ? (r[0] < 1 && r[1] < 1 ? T(`${r[0] * 100} to ${r[1] * 100} cm`, `${r[0] * 100} से ${r[1] * 100} सेमी`) : r[0] < 1 ? T(`${r[0] * 100} cm to ${r[1]} m`, `${r[0] * 100} सेमी से ${r[1]} मीटर`) : T(`${r[0]} to ${r[1]} m`, `${r[0]} से ${r[1]} मीटर`)) : T(`about ${r[0] * 100} cm`, `करीब ${r[0] * 100} सेमी`));
  const shallow = 0.4, fits = (k) => crops[k].root[0] <= shallow, allIn = () => mix.every((q) => state.drum[q]);

  /* ---------- words that follow the state ---------- */
  const say = {
    hero: () => T('A block of Mandla soil, 1.85 m deep', 'मंडला की मिट्टी का टुकड़ा, 1.85 मीटर गहरा'),
    clod: () => (!state.drop.n ? T('Two clods, held one metre up', 'दो ढेले, एक मीटर ऊपर') : state.drop.k === 'tired' ? T('Tired soil: it lands in hard lumps', 'थकी मिट्टी: सख़्त ढेले ही रह गए') : T('Living soil: it falls into crumbs', 'ज़िंदा मिट्टी: गिरते ही भुरभुरी')),
    roots: () => { const c = crops[state.crop], d = c.root[c.root.length - 1]; return state.field === 'shallow' && !fits(state.crop) ? T(`${c.en}: stopped by rock at 40 cm`, `${c.hi}: 40 सेमी पर चट्टान ने रोका`) : T(`${c.en}: roots down to ${metres(d)}`, `${c.hi}: जड़ें ${metres(d)} तक`); },
    pair: () => (state.pair === 'none' ? T('Wheat alone: one set of roots', 'सिर्फ़ गेहूँ: एक ही तरह की जड़ें') : T(`Wheat to 1.5 m, ${crops[state.pair].en.toLowerCase()} to ${metres(crops[state.pair].root[1])}`, `गेहूँ 1.5 मी तक, ${crops[state.pair].hi} ${metres(crops[state.pair].root[1])} तक`)),
    cover: () => ({ barerain: T('Bare soil, rain: water runs off the top', 'खुली मिट्टी, बारिश: पानी ऊपर से बह गया'), strawrain: T('Straw, rain: water sinks deep', 'पुआल, बारिश: पानी गहरे उतरा'), barenoon: T('Bare soil, noon: hot, dry and cracked', 'खुली मिट्टी, दोपहर: गर्म, सूखी, फटी हुई'), strawnoon: T('Straw, noon: cooler and still damp', 'पुआल, दोपहर: ठंडी और अब भी नम') })[state.cover + state.sky],
    drum: () => { const n = mix.filter((q) => state.drum[q]).length; return state.poured ? T('Poured: the worms come up to feed', 'खेत में डाला: केंचुए ऊपर आने लगे') : n === 6 ? T('All in. Ready after 48 hours', 'सब पड़ गया। 48 घंटे में तैयार') : n ? T(`In the drum: ${n} of 6`, `ड्रम में: 6 में से ${n}`) : T('An empty 200 litre drum', '200 लीटर का खाली ड्रम'); },
    order: () => T(`${state.order.tonnes} t of ${name(state.order.crop).toLowerCase()}: about ${acres()} acres`, `${state.order.tonnes} टन ${name(state.order.crop)}: करीब ${acres()} एकड़`),
  };
  const pairW = {
    none: ['Every root wants water from the same depths, at the same time.', 'सब जड़ें एक ही गहराई से, एक ही समय पर पानी माँगती हैं।'],
    chickpea: ['Chickpea drinks from the first metre and leaves the deeper water to the wheat. The pink knots on its roots take nitrogen from the air.', 'चना पहले मीटर से पानी लेता है, उससे नीचे का गेहूँ के लिए छोड़ देता है। इसकी जड़ों की गुलाबी गाँठें हवा से नाइट्रोजन लेती हैं।'],
    lentil: ['Lentil stays in the top 80 cm. Its roots carry the same pink knots, which take nitrogen from the air.', 'मसूर ऊपर के 80 सेमी में रहती है। इसकी जड़ों में भी वही गुलाबी गाँठें हैं, जो हवा से नाइट्रोजन लेती हैं।'],
    mustard: ['Mustard goes as deep as wheat, so the two compete below. We sow it in few rows, for a second crop to sell.', 'सरसों गेहूँ जितनी ही गहरी जाती है, इसलिए नीचे दोनों में होड़ रहती है। इसे कम कतारों में बोते हैं, ताकि बेचने को दूसरी फसल भी हो।'],
  };
  const coverW = {
    barerain: ['Drops beat the bare soil shut. Muddy water runs off and takes the best soil with it.', 'बूँदें खुली मिट्टी को दबाकर बंद कर देती हैं। मटमैला पानी बहता है और अच्छी मिट्टी साथ ले जाता है।'],
    strawrain: ['Straw breaks the fall of the drops. The water soaks in and waits for the crop.', 'पुआल बूँदों की चोट रोक लेता है। पानी भीतर उतरता है और फसल के काम आता है।'],
    barenoon: ['The top bakes and black soil cracks open. In a Ludhiana trial, straw kept the soil 1.4 to 12.7 °C cooler than this.', 'ऊपर की मिट्टी तपती है और काली मिट्टी फट जाती है। लुधियाना के एक परीक्षण में पुआल वाली मिट्टी इससे 1.4 से 12.7 °C ठंडी रही।'],
    strawnoon: ['The straw takes the sun. The soil stays cool and damp enough for worms to work near the top.', 'धूप पुआल झेल लेता है। मिट्टी इतनी ठंडी और नम रहती है कि केंचुए ऊपर तक काम करते हैं।'],
  };
  function words() {
    $('#say').textContent = say[state.view]();
    const c = crops[state.crop], stop = state.field === 'shallow' && !fits(state.crop), rows = [[T('Roots', 'जड़'), range(c.root)], [T('Sown', 'बुवाई'), T(...c.sow)], [T('Field', 'खेत'), state.field === 'deep' ? T('Room to go all the way down', 'जड़ों को पूरी जगह') : stop ? T('Too shallow. The roots spread along the rock', 'उथला है। जड़ें चट्टान पर फैल गईं') : T('Fits. Its roots end above the rock', 'ठीक है। जड़ें चट्टान से ऊपर ही रुक जाती हैं')]];
    $('#r-crop').innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('#r-pair').textContent = T(...pairW[state.pair]); $('#r-cover').textContent = T(...coverW[state.cover + state.sky]);
    $('#b-drum').textContent = state.poured ? T('Empty the drum and start again', 'ड्रम खाली करके फिर से') : allIn() ? T('Pour it on the field', 'खेत में डालिए') : T('Put everything in', 'सब कुछ डाल दीजिए');
    const n = acres(), k = state.order.crop, t = state.order.tonnes;
    $('#r-order').textContent = T(`Each block is one acre. At Mandla's average yield in 2008-09, ${t} ${t > 1 ? 'tonnes' : 'tonne'} of ${crops[k].en.toLowerCase()} needs about ${n} acres.`, `एक टुकड़ा यानी एक एकड़। मंडला की 2008-09 की औसत उपज से ${t} टन ${crops[k].hi} के लिए करीब ${n} एकड़ चाहिए।`);
    $('#msg').textContent = T(`Namaste, I would like ${t} ${t > 1 ? 'tonnes' : 'tonne'} of naturally grown ${crops[k].en.toLowerCase()}. Please tell me the price, the harvest date and a day I can visit the field.`, `नमस्ते, मुझे प्राकृतिक खेती का ${t} टन ${crops[k].hi} चाहिए। कृपया भाव, कटाई की तारीख़ और खेत देखने का दिन बताइए।`);
    $('#copy').textContent = T('Copy the message', 'संदेश कॉपी करें');
  }
  function buttons() {
    const chip = (v, on, label) => `<button type="button" data-v="${v}" aria-pressed="${on}">${label}</button>`, keys = Object.keys(crops);
    const fill = (id, h) => { const e = $(id), i = [...e.children].indexOf(document.activeElement); e.innerHTML = h; if (i >= 0) e.children[i].focus({ preventScroll: true }); };
    fill('#c-crop', keys.map((k) => chip(k, k === state.crop, name(k))).join('')); fill('#c-order', keys.map((k) => chip(k, k === state.order.crop, name(k))).join(''));
    fill('#c-pair', ['none', 'chickpea', 'lentil', 'mustard'].map((k) => chip(k, k === state.pair, k === 'none' ? T('Wheat only', 'सिर्फ़ गेहूँ') : name(k))).join(''));
    fill('#c-mix', mix.map((k) => chip(k, !!state.drum[k], `<b>${T(mixW[k][0], mixW[k][1])}</b><small>${T(mixW[k][2], mixW[k][3])}</small>`)).join(''));
    $$('.seg').forEach((s) => { const cur = s.dataset.key === 'tonnes' ? state.order.tonnes : state[s.dataset.key]; $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(cur) === b.dataset.v)); });
  }
  function flat() {
    // the drawing used when 3D is not available
    if (html.classList.contains('gl-on')) return; const v = state.view, k = v === 'order' ? state.order.crop : state.crop, set = v === 'pair' && state.pair !== 'none' ? ['wheat', state.pair] : [v === 'roots' || v === 'order' ? k : 'wheat'], rock = v === 'roots' && state.field === 'shallow' ? 0.4 : 1.72, tops = { wheat: '#e0ab3e', chickpea: '#4f9a3a', lentil: '#7fae62', mustard: '#ffd813', linseed: '#3558e0', kodo: '#a8683a', paddy: '#c9b13f', maize: '#4f9a3a' }, Y = (d) => 100 + d * 105; let s = `<path fill="#37291f" d="M90 100h220v194H90z"/><path fill="#5b463a" d="M90 150h220v144H90z"/><path fill="#23262c" d="M90 ${Y(rock)}h220v${294 - Y(rock)}H90z"/>`;
    if (v === 'cover') { if (state.sky === 'rain') s += `<path fill="#1d1512" d="M90 100h220v${state.cover === 'straw' ? 66 : 16}H90z"/>`; if (state.cover === 'straw') s += '<path fill="#e6c876" d="M90 93h220v9H90z"/>'; }
    if (v !== 'clod') for (let i = 0; i < 9; i++) { const q = set[i % 3 === 1 && set[1] ? 1 : 0], c = crops[q], x = 104 + i * 24, h = Math.min(80, c.h * 72), d = Math.min(rock, c.root[c.root.length - 1]); s += `<path stroke="#4f9a3a" stroke-width="3" d="M${x} 100v${-h}"/><ellipse cx="${x}" cy="${100 - h}" rx="7" ry="11" fill="${tops[q]}"/><path fill="none" stroke="#f1e2bd" stroke-width="2" d="M${x} 100q5 ${d * 50} -2 ${d * 105}M${x} 104q-9 ${d * 30} -10 ${d * 70}M${x} 104q9 ${d * 24} 11 ${d * 60}"/>`; }
    $('#flat').innerHTML = s;
  }
  function changed() { html.dataset.sky = state.view === 'cover' ? state.sky : ''; buttons(); words(); flat(); document.dispatchEvent(new CustomEvent('bhu')); }

  /* ---------- controls: each one first makes its own part of the page the one on show ---------- */
  let hold = -1; const own = (e) => { state.view = e.closest('[data-view]').dataset.view; hold = scrollY; };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.lang) { L = b.dataset.lang; html.dataset.l = html.lang = L; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === L)); try { localStorage.setItem('bhu-l', L); } catch (e) { /* private mode */ } changed(); return; }
    if (!b.closest('[data-view]')) return; own(b); const v = b.dataset.v, box = b.parentElement;
    if (b.dataset.drop) state.drop = { k: b.dataset.drop, n: state.drop.n + 1 };
    else if (box.id === 'c-crop') state.crop = v; else if (box.id === 'c-order') state.order.crop = v; else if (box.id === 'c-pair') state.pair = v;
    else if (box.id === 'c-mix') { if (state.poured) { state.poured = false; state.drum = {}; } state.drum[v] = !state.drum[v]; }
    else if (box.classList.contains('seg')) { if (box.dataset.key === 'tonnes') state.order.tonnes = +v; else state[box.dataset.key] = v; }
    else if (b.id === 'b-drum') { if (state.poured) { state.poured = false; state.drum = {}; } else if (allIn()) state.poured = true; else { mix.filter((q) => !state.drum[q]).forEach((q, i) => setTimeout(() => { state.drum[q] = true; changed(); }, i * 170)); return; } }
    else if (b.id === 'copy') { const done = () => { b.textContent = T('Copied', 'कॉपी हो गया'); setTimeout(words, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText($('#msg').textContent) : Promise.reject()).then(done, () => { const r = document.createRange(); r.selectNodeContents($('#msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = T('Selected. Now copy it', 'चुन लिया। अब कॉपी करें'); setTimeout(words, 2600); }); return; }
    changed();
  });

  /* ---------- reading on: the part in front of you is the part on show ---------- */
  const parts = $$('.panels [data-view]'), pin = $('.pin'); let tick = 0;
  function where() {
    tick = 0; if (hold >= 0 && Math.abs(scrollY - hold) < 48) return; hold = -1;
    const p = pin.getBoundingClientRect(), beside = p.width < innerWidth * 0.9, top = beside ? p.top : p.bottom, y = top + (innerHeight - top) * (beside ? 0.5 : 0.42);
    let v = parts[0]; for (const s of parts) if (s.getBoundingClientRect().top <= y) v = s;
    if (v.dataset.view !== state.view) { state.view = v.dataset.view; if (state.view === 'clod') state.drop = { k: '', n: 0 }; changed(); }
  }
  addEventListener('scroll', () => { tick ||= requestAnimationFrame(where); }, { passive: true }); addEventListener('resize', () => { tick ||= requestAnimationFrame(where); });
  try { const s = localStorage.getItem('bhu-l'); if (s === 'hi') { L = 'hi'; html.dataset.l = html.lang = 'hi'; $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === 'hi')); } } catch (e) { /* private mode */ }
  changed(); where();
})();
