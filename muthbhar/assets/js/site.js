/* Muthbhar: language, the field you sow, the seed-plot distance, the fodder sum and copied messages. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, A = window.ART;
  const dev = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]), num = (n) => n.toLocaleString('en-IN'), lang = () => html.dataset.l;
  const put = (el, e, m) => { if (el) el.replaceChildren(...[['en', e], ['mr', m]].map(([l, x]) => { const s = document.createElement('span'); s.lang = l; s.append(...[].concat(x)); return s; })); };
  const strong = (x) => { const s = document.createElement('strong'); s.textContent = x; return s; };
  const st = { seed: 'maize', sown: null, iso: 120, cows: 6, days: 30 };
  async function copy(text, el) { let ok = true; try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } t.remove(); } if (ok) put(el, 'Copied. Paste it into WhatsApp.', 'कॉपी झालं. व्हॉट्सॲपवर पेस्ट करा.'); else put(el, 'Copying is blocked here. Try in your browser.', 'इथे कॉपी होत नाही. तुमच्या ब्राउझरमध्ये करून बघा.'); }
  const both = (e, m) => (lang() === 'en' ? e : lang() === 'mr' ? m : `${e}\n${m}`);

  /* home: tap the soil and a plant comes up */
  function field(anim) {
    const el = $('#field'); if (!el) return; const W = el.clientWidth, H = el.clientHeight, y = H - 172; el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (!st.sown) { st.sown = []; const n = Math.max(4, Math.round(W / 105)), order = ['maize', 'beet', 'jowar', 'lucerne']; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; if (W > 820 && lang() !== 'both' && u < 0.5) { st.sown.push([u, i % 2 ? 'lucerne' : 'beet', 0.62]); } else st.sown.push([u, order[(i * 3 + 1) % 4], 0.86 + (i % 3) * 0.05]); } }
    let clods = ''; for (let i = 0; i < W / 26; i++) clods += A.E((i * 137) % W, y + 26 + ((i * 53) % 132), 5 + (i % 4) * 2, 3 + (i % 3), i % 2 ? '#3a2d26' : '#1f1713');
    el.innerHTML = A.R(0, y, W, 172, '#2a201b') + clods + st.sown.map(([u, k, s], i) => A.plant(k, u * W, y + 2, s, anim && i === st.sown.length - 1 ? 'plant' : '')).join('');
    $$('[data-seed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.seed === st.seed));
  }
  /* members: pollen and distance */
  function iso() {
    const el = $('#iso'); if (!el) return; const d = st.iso, ok = d >= 400 ? 2 : d >= 200 ? 1 : 0, narrow = innerWidth < 700, W = narrow ? 760 : 1100, H = 330, gap = 190 + (d - 20) / 480 * (W - 470), x2 = 120 + gap; el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const plot = (x, n) => Array.from({ length: n }, (_, i) => A.plant('maize', x + i * 34, 262, 0.55 + (i % 2) * 0.04)).join(''); let dust = ''; const reach = 200 * (W - 470) / 480; for (let i = 0; i < 64; i++) { const t = ((i * 29) % 64) / 64, far = Math.pow(t, 0.8) * reach * 1.5, x = x2 - 30 - far, y = 96 + ((i * 47) % 84) + Math.sin(i) * 10; if (x > 40) dust += `<circle cx="${x}" cy="${y}" r="${5 - t * 2.6}" fill="#99154b" opacity="${1 - t * 0.75}"/>`; }
    const c = ['#d8d2cc', '#1259a8', '#ffffff'][ok], tag = A.G(`translate(${narrow ? 66 : 74} 8)`, `<path d="M16 0H88L104 16V72H0V16Z" fill="${c}" stroke="#1c1613" stroke-width="3"/><circle cx="52" cy="15" r="6" fill="#dcebf6" stroke="#1c1613" stroke-width="3"/>${ok ? A.L('M34 46 l13 13 l24 -26', ok === 1 ? '#fff' : '#1f6a35', 8) : A.L('M38 34 l28 28 M66 34 l-28 28', '#99154b', 8)}`);
    el.innerHTML = A.R(0, 0, W, H, '#dcebf6') + A.R(0, 260, W, 70, '#2a201b') + plot(58, 4) + plot(x2, 4) + dust + tag + A.L(`M170 296 H${x2 - 10} M170 288 v16 M${x2 - 10} 288 v16`, '#f7b917', 4);
    put($('#o-iso'), `${d} m`, `${dev(d)} मी`);
    put($('#s-iso'), ['Too close. This maize is good fodder, but its seed would be mixed.', 'Far enough for certified seed: a blue tag, if the plot also passes inspection.', 'Far enough even for foundation seed: a white tag, if the plot also passes inspection.'][ok], ['फार जवळ. हा मका चाऱ्यासाठी चांगला, पण बियाणं भेसळ होईल.', 'प्रमाणित बियाण्याइतकं लांब: तपासणीत पास झाल्यास निळा टॅग.', 'पायाभूत बियाण्याइतकं लांब: तपासणीत पास झाल्यास पांढरा टॅग.'][ok]);
  }
  /* order: 20 kg a day for each grown animal, a quarter of it lucerne */
  function shed() {
    const el = $('#shed'); if (!el) return; const kg = st.cows * 20 * st.days, l = kg / 4, m = kg - l, trips = Math.max(1, Math.round(kg / 100)); put($('#o-cows'), String(st.cows), dev(st.cows)); $$('[data-days]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.days === st.days));
    put($('#s-sum'), [strong(`${num(kg)} kg`), `green fodder: ${num(m)} kg maize or jowar and ${num(l)} kg lucerne. Keep 6 kg of dry fodder a day for each animal too.`], [strong(`${dev(num(kg))} किलो`), `हिरवा चारा: ${dev(num(m))} किलो मका किंवा ज्वारी आणि ${dev(num(l))} किलो लसूणघास. शिवाय प्रत्येक जनावराला रोज ६ किलो सुका चारा द्या.`]);
    const n = st.cows, W = 640, cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 20 ? 5 : 6, rows = Math.ceil(n / cols), k = Math.min(W / cols / 300, 300 / rows / 218), cw = W / cols, ch = 222 * k; let s = A.R(0, 0, W, 470, '#7d0f3c'); s += A.R(0, 412, W, 58, '#2a201b');
    for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols, y = 404 - (rows - 1 - r) * ch; s += A.G(`translate(${c * cw + (cw - 290 * k) / 2} ${y}) scale(${k})`, A.cow({ p: ['#1c1613', '#b5532a', '#f7b917'][i % 3] })); }
    const b = Math.min(60, Math.ceil(kg / 300)); for (let i = 0; i < b; i++) s += A.bundle(14 + (i % 20) * 32 + (i >= 20 ? 16 : 0), 456 + Math.floor(i / 20) * 7, 0.42, i % 4 ? '#1f6a35' : '#7a4fb0', i % 4 ? '#7ab648' : '#3a9140'); el.setAttribute('viewBox', `0 0 ${W} 474`); el.innerHTML = s;
  }
  function words() { $$('option[data-en]').forEach((o) => { o.textContent = lang() === 'en' ? o.dataset.en : lang() === 'mr' ? o.dataset.mr : `${o.dataset.en} / ${o.dataset.mr}`; }); $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang())); html.lang = lang() === 'mr' ? 'mr' : 'en'; }
  function draw() { words(); $$('[data-art]').forEach((e) => { if (!e.firstChild) e.innerHTML = A.ART[e.dataset.art](); }); field(); iso(); shed(); for (const [i, k] of [['#r-iso', 'iso'], ['#r-cows', 'cows']]) if ($(i)) $(i).value = st[k]; }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'), f = e.target.closest('#field');
    if (f) { const r = f.getBoundingClientRect(); st.sown.push([(e.clientX - r.left) / r.width, st.seed, 0.72 + Math.random() * 0.24]); if (st.sown.length > 60) st.sown.shift(); field(true); return; }
    if (!b) return;
    if (b.dataset.lang) { html.dataset.l = b.dataset.lang; try { localStorage.setItem('mut-l', b.dataset.lang); } catch (x) { /* private mode */ } draw(); }
    else if (b.dataset.seed) { st.seed = b.dataset.seed; st.sown.push([0.06 + Math.random() * 0.88, st.seed, 0.72 + Math.random() * 0.24]); field(true); }
    else if (b.id === 'clear') { st.sown = []; field(); } else if (b.dataset.days) { st.days = +b.dataset.days; shed(); }
    else if (b.id === 'copy-order') { const kg = st.cows * 20 * st.days; copy(both(`Hello Muthbhar, I have ${st.cows} animals. For ${st.days} days I need ${num(kg)} kg green fodder: ${num(kg * 0.75)} kg maize or jowar and ${num(kg / 4)} kg lucerne. Please send the rate and the first day.`, `नमस्कार मूठभर, माझ्याकडे ${dev(st.cows)} जनावरं आहेत. ${dev(st.days)} दिवसांसाठी ${dev(num(kg))} किलो हिरवा चारा हवा: ${dev(num(kg * 0.75))} किलो मका किंवा ज्वारी आणि ${dev(num(kg / 4))} किलो लसूणघास. भाव आणि पहिला दिवस कळवा.`), $('#s-order')); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'r-iso') { st.iso = +e.target.value; iso(); } if (e.target.id === 'r-cows') { st.cows = +e.target.value; shed(); } });
  document.addEventListener('submit', (e) => { if (e.target.id !== 'join') return; e.preventDefault(); const v = (i) => $(i).value.trim(), o = $('#j-water').selectedOptions[0].dataset; copy(both(`Hello Muthbhar, I am ${v('#j-name')} from ${v('#j-village')}. I farm ${v('#j-acres')} acres. Water: ${o.en}. I would like to join.`, `नमस्कार मूठभर, मी ${v('#j-name')}, गाव ${v('#j-village')}. माझी ${dev(v('#j-acres'))} एकर जमीन आहे. पाणी: ${o.mr}. मला सभासद व्हायचं आहे.`), $('#s-join')); });
  let w0 = innerWidth; addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; field(); iso(); } });

  // inside a preview frame the page swaps itself in place; on a website the links work as usual
  if (!/websitopedia|localhost/.test(location.host)) document.addEventListener('click', async (e) => { const a = e.target.closest('a[href]'), m = a && a.getAttribute('href').match(/^(\w+)\.html(#\w+)?$/); if (!m || e.ctrlKey || e.metaKey) return; e.preventDefault(); try { const d = new DOMParser().parseFromString(await (await fetch(`${m[1]}.html`)).text(), 'text/html'); $('main').replaceWith(document.adoptNode($('main', d))); $('nav').replaceWith(document.adoptNode($('nav', d))); document.body.dataset.page = m[1]; document.title = d.title; st.sown = null; draw(); html.style.scrollBehavior = 'auto'; (m[2] ? $(m[2]) : document.body).scrollIntoView(); html.style.scrollBehavior = ''; } catch (x) { location.href = a.href; } });
  draw();
})();
