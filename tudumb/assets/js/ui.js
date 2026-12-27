/* Tudumb: where the page is, what is chosen, and every word that changes. scene.js draws it. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement;
  const ids = $$('.card').map((c) => c.id);
  const S = { at: 'rain', rain: 420, farm: 'organic', cut: 55, flesh: 'white', month: 8, item: 'organic', tonnes: 5, people: [{ n: 'Sample farmer 1', v: 'Village A', r: 2, g: 0 }, { n: 'Sample farmer 2', v: 'Village B', r: 1, g: 1 }, { n: 'Sample farmer 3', v: 'Village A', r: 4, g: 0.5 }] };
  const O = (window.TUD = { S, ids, lang: 'en', free: [0, 0, 1, 1], W: 1, H: 1, note: 0 });
  const dev = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]), num = (n) => n.toLocaleString('en-IN'), two = (e, m) => [e, m];
  const put = (el, [e, m]) => { el.replaceChildren(...[['en', e], ['mr', m]].map(([l, x]) => { const s = document.createElement('span'); s.lang = l; s.textContent = x; return s; })); };
  const tell = (what) => document.dispatchEvent(new CustomEvent('tud', { detail: what }));
  const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], MR = ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'];
  const YEAR = [
    ['Rice is sold. The last winter guava is picked.', 'भात विकला गेला. हिवाळी पेरूची शेवटची तोडणी.'], ['Fields rest. Some with water grow summer rice.', 'शेतं विसावतात. पाणी असलेले उन्हाळी भात घेतात.'], ['Guava that flowered in October is ripe.', 'ऑक्टोबरच्या फुलांचा पेरू पिकतो.'], ['The last spring guava. Guava trees need water now.', 'वसंतातला शेवटचा पेरू. आता झाडांना पाणी हवं.'],
    ['Heat. We mend bunds and clean the tank.', 'कडक ऊन. बांध नीट करतो, तळं साफ करतो.'], ['Rain comes. Rice nursery is sown, guava flowers.', 'पाऊस येतो. भाताची रोपवाटिका पेरतो, पेरूला फुलं येतात.'], ['Every hand is in the mud, planting rice.', 'सगळे चिखलात, भाताची रोवणी सुरू.'], ['Rice is green. Cranes hide their nests in it.', 'भात हिरवागार. सारस त्यात घरटं लपवतात.'],
    ['Rice sends up its ears.', 'भाताला लोंब्या येतात.'], ['Rain stops. Early rice turns gold.', 'पाऊस थांबतो. लवकरचा भात पिवळा होतो.'], ['Rice is cut. Winter guava starts, the best of the year.', 'भाताची कापणी. हिवाळी पेरू सुरू, वर्षातला सर्वात चांगला.'], ['Threshing, and guava in the market.', 'मळणी, आणि बाजारात पेरू.']];
  const load = () => { const kg = S.tonnes * 1000, g = S.item === 'guava'; return { g, kg, units: g ? kg / 20 : kg / 50, land: g ? Math.round(kg / 56.4) : Math.round(kg / 1256 * 2.471 * 2) / 2 }; };
  O.load = load;
  function says() {
    const s = {}; const r = S.rain;
    s.rain = r >= 1237 ? two('Tudumb! 1,237 mm, a normal June to September in Gondia.', 'तुडुंब! १,२३७ मिमी, गोंदियाचा नेहमीचा जून ते सप्टेंबर.') : r < 200 ? two('Cracked mud. Nobody can plant yet.', 'भेगाळलेला चिखल. अजून रोवणी होत नाही.') : r < 800 ? two('Water for the nursery. Keep going.', 'रोपवाटिकेपुरतं पाणी. अजून पाडा.') : two('Enough to plant. Nearly at the brim.', 'रोवणीपुरतं पाणी. काठ जवळ आला.');
    s.rice = { organic: two('Compost and dung, no factory chemicals. We write “organic” on a sack only with the certificate in hand.', 'शेणखत आणि कंपोस्ट, कारखान्याची रसायनं नाहीत. प्रमाणपत्र हातात असेल तरच पोत्यावर “सेंद्रिय” लिहितो.'), regular: two('Measured fertiliser from the sack. It costs the buyer less, and we say plainly what it is.', 'पोत्यातलं खत, मोजून. खरेदीदाराला स्वस्त पडतं, आणि ते काय आहे हे आम्ही स्पष्ट सांगतो.'), name: two('Long and scented, yes. But the name “basmati” belongs to rice from a protected northern area. Ours is sold as Gondia long-grain.', 'लांब आणि सुवासिक, हो. पण “बासमती” हे नाव उत्तरेच्या संरक्षित भागातल्या तांदळाचं. आमचा तांदूळ “गोंदिया लांब दाणा” म्हणून विकतो.') }[S.farm];
    s.guava = S.flesh === 'white' ? two('Sardar (L-49): about 168 g each, 56 kg a tree. Keeps about 80 hours.', 'सरदार (L-49): प्रत्येकी सुमारे १६८ ग्रॅम, झाडाला ५६ किलो. सुमारे ८० तास टिकतो.') : two('Pink inside, good for juice and pulp. Each kind keeps for its own time.', 'आतून गुलाबी, रस आणि गरासाठी छान. प्रत्येक जात वेगळा वेळ टिकते.');
    s.year = YEAR[S.month - 1];
    const L = S.people, a = L.reduce((x, p) => x + p.r, 0), b = L.reduce((x, p) => x + p.g, 0);
    s.members = O.note === 1 ? two('List copied. Paste it into Excel.', 'यादी कॉपी झाली. एक्सेलमध्ये पेस्ट करा.') : O.note === 2 ? two('Copying is blocked here. Try in your browser.', 'इथे कॉपी होत नाही. तुमच्या ब्राउझरमध्ये करून बघा.') : two(`${L.length} members, ${a} acres of rice, ${b} of guava. The first three are samples. Nothing is sent.`, `${dev(L.length)} सभासद, भात ${dev(a)} एकर, पेरू ${dev(b)} एकर. पहिले तीन नमुने आहेत. माहिती कुठेही जात नाही.`);
    const o = load(); s.order = O.note === 1 ? two('Order copied. Paste it into WhatsApp.', 'मागणी कॉपी झाली. व्हॉट्सॲपवर पेस्ट करा.') : O.note === 2 ? two('Copying is blocked here. Try in your browser.', 'इथे कॉपी होत नाही. तुमच्या ब्राउझरमध्ये करून बघा.') : o.g ? two(`${num(o.units)} crates of 20 kg, from about ${o.land} trees`, `२० किलोचे ${dev(num(o.units))} क्रेट, सुमारे ${dev(o.land)} झाडांचे`) : two(`${num(o.units)} sacks of 50 kg, from about ${o.land} acres`, `५० किलोची ${dev(num(o.units))} पोती, सुमारे ${dev(o.land)} एकरांतली`);
    s.visit = two('Gondia district, Maharashtra. Best from November, when rice is cut and guava is ripe.', 'गोंदिया जिल्हा, महाराष्ट्र. नोव्हेंबरपासून या, तेव्हा भात कापतो आणि पेरू पिकतो.');
    return s;
  }
  function words() {
    const s = says(); for (const i of ids) put($(`#${i} .say`), s[i]);
    put($('#o-rain'), two(`${num(S.rain)} mm`, `${dev(num(S.rain))} मिमी`)); put($('#o-month'), two(EN[S.month - 1], MR[S.month - 1])); 
    $$('.seg').forEach((g) => $$('button', g).forEach((b) => b.setAttribute('aria-pressed', String(S[g.dataset.key]) === b.dataset.v)));
    for (const [id, k] of [['rain', 'rain'], ['cut', 'cut'], ['month', 'month']]) { const e = $(`#r-${id}`); e.value = S[k]; e.style.setProperty('--p', `${(S[k] - e.min) / (e.max - e.min) * 100}%`); }
    $('#r-rain').setAttribute('aria-valuetext', `${S.rain} mm`); $('#r-month').setAttribute('aria-valuetext', EN[S.month - 1]);
  }
  // the part of the screen that words and controls leave free, for the picture
  function measure() {
    const c = $(`#${S.at}`), a = $('.tell', c).getBoundingClientRect(), b = $('.ctl', c).getBoundingClientRect(), W = innerWidth, H = innerHeight, n = $('nav').getBoundingClientRect().top, narrow = W <= 760, low = !narrow && H <= 520 && W <= 960;
    O.W = W; O.H = H; O.narrow = narrow;
    O.free = narrow ? [0, a.bottom + 6, W, b.top] : low ? [0, a.bottom, W * 0.54, n] : O.lang === 'both' ? [W * 0.3, 80, W * 0.72, n] : [Math.max(a.right, b.right) + 10, 70, W, n];
  }
  function go(id, focus) {
    if (!ids.includes(id)) id = 'rain'; S.at = id; O.note = 0; $$('.card').forEach((c) => { c.hidden = c.id !== id; }); $$('nav button').forEach((b) => (b.dataset.go === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    words(); measure(); tell('go'); if (focus) { $(`#h-${id}`).focus({ preventScroll: true }); try { history.replaceState(null, '', `#${id}`); } catch (e) { /* framed */ } }
  }
  const step = (d) => { const i = ids.indexOf(S.at) + d; if (ids[i]) go(ids[i], true); };
  function lang(l) { O.lang = l; html.dataset.l = l; html.lang = l === 'mr' ? 'mr' : 'en'; $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === l)); words(); measure(); tell('lang'); try { localStorage.setItem('tud-l', l); } catch (e) { /* private mode */ } }
  async function copy(text) { let ok = 1; try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); ok = 2; try { if (document.execCommand('copy')) ok = 1; } catch (e2) { /* blocked */ } t.remove(); } O.note = ok; words(); setTimeout(() => { O.note = 0; words(); }, 3000); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go],[data-lang],[data-v],button'); if (!b) return;
    if (b.dataset.go) { e.preventDefault(); go(b.dataset.go, true); } else if (b.dataset.lang) lang(b.dataset.lang);
    else if (b.dataset.v) { const k = b.closest('[data-key]').dataset.key; S[k] = k === 'tonnes' ? +b.dataset.v : b.dataset.v; O.note = 0; words(); measure(); tell(k); }
    else if (b.id === 'more') $('#info').showModal(); else if (b.id === 'shut') $('#info').close();
    else if (b.id === 'copy-list') copy([['Name', 'Village', 'Rice acres', 'Guava acres'], ...S.people.map((p) => [p.n, p.v, p.r, p.g])].map((r) => r.map((x) => String(x).replace(/[\t\r\n]/g, ' ').replace(/^[=+\-@]/, "'$&")).join('\t')).join('\n'));
    else if (b.id === 'copy-order') { const o = load(), n = { organic: ['organic rice', 'सेंद्रिय तांदूळ'], regular: ['regular rice', 'साधा तांदूळ'], guava: ['guava', 'पेरू'] }[S.item], en = `Hello Tudumb, I want ${S.tonnes} t of ${n[0]} (${o.units} ${o.g ? 'crates of 20' : 'sacks of 50'} kg). Please send the price and the date.`, mr = `नमस्कार तुडुंब, मला ${dev(S.tonnes)} टन ${n[1]} हवा आहे (${o.g ? '२० किलोचे' : '५० किलोची'} ${dev(o.units)} ${o.g ? 'क्रेट' : 'पोती'}). भाव आणि तारीख कळवा.`; copy(O.lang === 'en' ? en : O.lang === 'mr' ? mr : `${en}\n${mr}`); }
  });
  for (const k of ['rain', 'cut', 'month']) $(`#r-${k}`).addEventListener('input', (e) => { S[k] = +e.target.value; words(); measure(); tell(k); });
  $('#join').addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; if (S.people.length >= 60) return; S.people.push({ n: f.n.value.trim(), v: f.v.value.trim(), r: +f.r.value || 0, g: +f.g.value || 0 }); f.n.value = ''; f.n.focus(); O.note = 0; words(); tell('people'); });
  // one swipe or one turn of the wheel is one place
  let quiet = 0, x0 = null; addEventListener('wheel', (e) => { if (e.target.closest?.('dialog') || e.ctrlKey) return; const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, t = performance.now(); if (Math.abs(d) < 12 || t < quiet) { if (t < quiet) quiet = Math.max(quiet, t + 160); return; } quiet = t + 900; step(Math.sign(d)); }, { passive: true });
  const cv = $('#gl'); cv.addEventListener('pointerdown', (e) => { x0 = e.clientX; cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointerup', (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 46) step(d < 0 ? 1 : -1); else tell('tap'); }); cv.addEventListener('pointercancel', () => { x0 = null; });
  addEventListener('keydown', (e) => { if (e.target.closest?.('input,dialog')) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  addEventListener('resize', () => { measure(); tell('size'); }); document.fonts?.ready.then(() => { measure(); tell('size'); }); addEventListener('hashchange', () => { const h = location.hash.slice(1); if (ids.includes(h) && h !== S.at) go(h); });
  let l0 = 'en'; try { l0 = new URLSearchParams(location.search).get('l') || localStorage.getItem('tud-l') || 'en'; } catch (e) { /* private mode */ }
  lang(['en', 'both', 'mr'].includes(l0) ? l0 : 'en'); go(location.hash.slice(1) || 'rain');
  const hot = window.claude?.hot, F = ['f-name', 'f-village', 'f-rice', 'f-guava']; hot?.snapshot?.(() => ({ S, l: O.lang, f: F.map((i) => $(`#${i}`).value) })); hot?.ready?.((d) => { if (!d?.S) return; Object.assign(S, d.S); F.forEach((i, k) => { $(`#${i}`).value = d.f?.[k] ?? ''; }); lang(d.l); go(S.at); tell('people'); });
})();
