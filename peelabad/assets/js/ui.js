// Stops, words, choices and the ride itself.
import { World } from './world.js';
import { cl, lerp } from './art.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], root = document.documentElement;
const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)');
const IDS = ['home', 'sow', 'flower', 'cut', 'press', 'order', 'ask'], boards = $$('.board'), map = $('#map'), next = $('#next');
const S = { hour: 9, gap: 15, grow: 1, pct: 75, cutK: 1, seed: 60, oil: .3, cake: .3, seedK: 0, open: 1, bees: 1, order: { bottle: 0, tin: 0, sack: 0 }, toss: 0, tossed: '', who: 'sell', whoK: 1, sway: 1, lean: 0, speed: 0, gone: 0, still: false };
const W = World($('#back'), $('#front'), S);
let sharp = Q.has('lite') ? 1.25 : 2, slow = 0, even = false, lang = 'en', cur = 0, u = 0, from = 0, goal = 0, t0 = 0, dur = 0, moving = false, rects = [], drag = null;
const isStill = () => calm.matches || Q.has('still');

const T = {
  gap: { 5: ['Crowded. Every plant grows thin, so extra seedlings are pulled out at 15 to 25 days.', 'बहुत पास। हर पौधा पतला रह जाता है, इसलिए 15 से 25 दिन पर फालतू पौधे निकाल देते हैं।'], 15: ['Just right. Each plant has room for its leaves and roots.', 'बिल्कुल सही। हर पौधे की पत्तियों और जड़ों को जगह मिलती है।'], 30: ['Too far apart. Bare soil is an open door for weeds.', 'बहुत दूर। खाली मिट्टी में खरपतवार उग आते हैं।'] },
  hour: h => h < 8 ? ['Early. Many of today’s flowers are still shut.', 'अभी जल्दी है। आज के कई फूल अभी बंद हैं।'] : h < 10 ? ['The busiest time. About half of the day’s new flowers open between 8 and 10.', 'सबसे चहल-पहल का समय। दिन के लगभग आधे नए फूल 8 से 10 बजे के बीच खिलते हैं।'] : h <= 12 ? ['Still busy. Bees and other insects keep coming until about noon.', 'अभी भी रौनक है। मधुमक्खियाँ और दूसरे कीट लगभग दोपहर तक आते रहते हैं।'] : h < 16 ? ['Quieter now. Only a few bees are still at work.', 'अब शांति है। कुछ ही मधुमक्खियाँ काम पर हैं।'] : ['Evening. The bees are going back to their boxes.', 'शाम हो गई। मधुमक्खियाँ अपने बक्सों में लौट रही हैं।'],
  pct: { 25: ['Too early. Most of the seed is still green and soft.', 'बहुत जल्दी। ज़्यादातर दाना अभी हरा और नरम है।'], 50: ['Not yet. Give it a few more days.', 'अभी नहीं। कुछ दिन और रुकिए।'], 75: ['Now! Three pods in every four have turned, so we cut.', 'अभी! हर चार में से तीन फलियाँ पक गईं, अब कटाई।'], 100: ['Too late. Dry pods split open and seed falls on the ground.', 'देर हो गई। सूखी फलियाँ चटकती हैं और दाना ज़मीन पर गिरता है।'] },
  who: { sell: ['Farmers: tell us your village and how many quintals you have.', 'किसान भाई-बहन: अपना गाँव और कितने क्विंटल सरसों है, बताइए।'], stock: ['Shops: tell us your town and which packs you sell most.', 'दुकानदार: अपना शहर और कौन सा पैक ज़्यादा बिकता है, बताइए।'], visit: ['Visitors: the field is yellowest from mid December to January.', 'मेहमान: खेत दिसंबर के बीच से जनवरी तक सबसे पीला रहता है।'] },
  pack: { bottle: ['1 litre bottle', '1 लीटर बोतल'], tin: ['15 kg tin', '15 किलो टिन'], sack: ['50 kg seed sack', '50 किलो बीज की बोरी'] }
};
const L = a => a[lang === 'hi' ? 1 : 0], put = (q, a) => { const e = $(q); if (e.textContent !== L(a)) e.textContent = L(a); };
function words() {
  put('#gap-t', T.gap[S.gap]); put('#hour-t', T.hour(S.hour)); put('#pct-t', T.pct[S.pct]); put('#who-t', T.who[S.who]);
  const h = Math.floor(S.hour), m = S.hour % 1 ? '30' : '00', h12 = (h + 11) % 12 + 1; $('#hour-o').textContent = lang === 'hi' ? `${h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : 'शाम'} ${h12}:${m}` : `${h12}:${m} ${h < 12 ? 'AM' : 'PM'}`; $('#hour').setAttribute('aria-valuetext', $('#hour-o').textContent);
  $('#seed-o').textContent = `${S.seed} ${lang === 'hi' ? 'किलो' : 'kg'}`; $('#oil-o').textContent = `${Math.round(S.seed * .33)} ${lang === 'hi' ? 'किलो' : 'kg'}`; $('#cake-o').textContent = `${Math.round(S.seed * .63)} ${lang === 'hi' ? 'किलो' : 'kg'}`;
  let n = 0; for (const k in S.order) { $(`#n-${k}`).textContent = S.order[k]; n += S.order[k]; $(`[data-less=${k}]`).disabled = !S.order[k]; } $$('[data-more]').forEach(e => e.disabled = n >= 24); $('#copy').disabled = !n; $('#copy-t').textContent = n ? (n >= 24 ? L(['Both wagons are full.', 'दोनों डिब्बे भर गए।']) : L([`${n} ${n > 1 ? 'packs' : 'pack'} on the train.`, `गाड़ी में ${n} पैक।`])) : L(['The wagons are empty. Tap + to load.', 'डिब्बे खाली हैं। + दबाकर भरिए।']);
}
function setLang(l) { lang = l; root.lang = l; root.dataset.l = l; $$('[data-lang]').forEach(e => e.setAttribute('aria-pressed', e.dataset.lang === l)); $$('[data-en]').forEach(e => e.setAttribute('aria-label', e.dataset[l])); try { localStorage.setItem('peelabad-l', l); } catch { } words(); fit(); kick(); }

// ---------- the ride ----------
function fit() {
  const w = root.clientWidth, h = innerHeight; root.classList.toggle('tall', w >= 760 && w < h * .95); W.size(w, h, map.offsetHeight, sharp);
  root.style.setProperty('--post', Math.round(W.G.base) + 'px');
  boards.forEach((e, i) => { e.style.transform = 'none'; const s = e.hidden; e.hidden = false; const q = e.getBoundingClientRect(); rects[i] = { left: q.left, right: q.right, bottom: q.bottom, top: q.top }; e.style.setProperty('--leg', Math.max(0, W.G.base + 8 - q.bottom) + 'px'); e.hidden = s; }); shift(); lamp();
}
function shift() { boards.forEach((e, i) => { const x = (i - u) * W.D, off = Math.abs(x) > root.clientWidth * 1.15; if (e.hidden !== off) e.hidden = off; if (!off) e.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; }); map.style.setProperty('--u', cl(u, 0, 6).toFixed(4)); }
function lamp() { const q = rects[cur]; if (!q) return; if (innerHeight <= 480 && root.clientWidth >= 560) { next.style.left = root.clientWidth - 62 + 'px'; next.style.top = '52px'; return; } next.style.left = q.right - next.offsetWidth - (W.G.phone ? 14 : 30) + 'px'; next.style.top = q.bottom + 14 + 'px'; }
function mark() { lamp(); boards.forEach((e, i) => { e.inert = i !== cur; }); $$('#map a').forEach((a, i) => { a.setAttribute('aria-current', i === cur ? 'page' : 'false'); a.classList.toggle('past', i < cur); }); next.classList.toggle('stop', moving); next.hidden = false; const last = cur === 6; next.dataset.en = last ? 'Back to the first stop' : 'Next stop'; next.dataset.hi = last ? 'पहले स्टेशन पर वापस' : 'अगला स्टेशन'; next.setAttribute('aria-label', next.dataset[lang]); next.classList.toggle('back', last); }
function go(i, focus) {
  i = cl(i, 0, 6); const same = i === cur && !moving && Math.abs(u - i) < .001; cur = i; goal = i; if (location.hash.slice(1) !== IDS[i]) history.replaceState(null, '', '#' + IDS[i]); if (same) { mark(); return; }
  if (isStill()) { u = i; moving = false; shift(); mark(); kick(); } else { from = u; t0 = performance.now(); dur = 1250 + Math.min(3, Math.abs(goal - u)) * 900; moving = true; mark(); kick(); }
  if (focus) boards[i].querySelector('h1,h2').focus({ preventScroll: true });
}
const ease = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, tween = {};
const to = (k, v, ms = 700) => { if (isStill()) { S[k] = v; kick(); return; } tween[k] = [S[k], v, performance.now(), ms]; kick(); };
let raf = 0, last = 0, clock = 3;
function frame(n) {
  raf = 0; even = !even; if (even && !moving && !drag && !isStill() && !Object.keys(tween).length && n - last < 26) { kick(); return; } const gapMs = n - last;
  if (sharp > 1 && !isStill()) { slow = gapMs > 45 && gapMs < 400 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24) { slow = 0; sharp = sharp > 1.25 ? 1.25 : 1; fit(); } } // a slow phone gets a softer picture, not a jerky ride
  const dt = Math.min(.05, (n - last) / 1000 || .016); last = n; const st = isStill(); S.still = st; S.sway = st ? 0 : 1; if (!st) clock += dt; const u0 = u;
  if (moving && !drag) { const q = cl((n - t0) / dur); u = lerp(from, goal, ease(q)); if (q >= 1) { u = goal; moving = false; mark(); } }
  for (const k in tween) { const [a, z, s, ms] = tween[k], q = cl((n - s) / ms); S[k] = lerp(a, z, k === 'toss' ? q : 1 - Math.pow(1 - q, 3)); if (q >= 1) delete tween[k]; }
  const v = (u - u0) * W.D / dt; S.speed = lerp(S.speed, cl(Math.abs(v) / 900), .2); S.lean = lerp(S.lean, cl(v / 1400, -1, 1), .12); if (u !== u0) shift();
  W.draw(u, clock, dt, rects); if (!st && !document.hidden) kick();
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

// ---------- choices ----------
$$('[data-pick]').forEach(e => e.addEventListener('click', () => { const [k, v] = e.dataset.pick.split('='); S[k] = isNaN(v) ? v : +v; $$(`[data-pick^="${k}="]`).forEach(x => x.setAttribute('aria-pressed', x === e)); words(); if (k === 'gap') { S.grow = .25; to('grow', 1, 900); } if (k === 'pct') { S.cutK = +v === 75 ? 0 : S.cutK; to('cutK', +v === 75 ? 1 : 0, 500); } if (k === 'who') { S.whoK = 0; to('whoK', 1, 450); } kick(); }));
const beesAt = h => h < 7 ? .05 : h < 8 ? .25 : h <= 10 ? 1 : h <= 12 ? .8 : h < 14 ? .35 : h < 16 ? .2 : h < 17 ? .1 : 0, openAt = h => h < 7 ? .15 : h < 8 ? .45 : h < 10 ? .8 + (h - 8) * .1 : 1;
$('#hour').addEventListener('input', e => { S.hour = +e.target.value; to('bees', beesAt(S.hour), 500); to('open', openAt(S.hour), 500); words(); });
$('#seed').addEventListener('input', e => { S.seed = +e.target.value; to('oil', S.seed / 200, 500); to('cake', S.seed / 200, 500); words(); });
$$('[data-more],[data-less]').forEach(e => e.addEventListener('click', () => { const k = e.dataset.more || e.dataset.less; S.order[k] += e.dataset.more ? 1 : -1; if (e.dataset.more && !isStill()) { S.tossed = k; S.toss = 1; to('toss', 0, 620); } else S.toss = 0; words(); kick(); }));
$('#copy').addEventListener('click', async () => { const got = Object.keys(S.order).filter(k => S.order[k]).map(k => `${S.order[k]} x ${T.pack[k][lang === 'hi' ? 1 : 0]}`).join('\n'), msg = L([`Hello Peelabad, I would like to order:\n${got}\nPlease send me the price.`, `नमस्ते पीलाबाद, मुझे यह चाहिए:\n${got}\nकृपया दाम बताइए।`]); let ok = true; try { await navigator.clipboard.writeText(msg); } catch { ok = false; const a = document.createElement('textarea'); a.value = msg; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch { } a.remove(); $('#copy').focus(); } $('#copy-t').textContent = ok ? L(['Copied. Paste it in WhatsApp. Nothing was sent.', 'कॉपी हो गया। WhatsApp में पेस्ट करें। कुछ भेजा नहीं गया।']) : L(['This browser did not allow the copy.', 'इस ब्राउज़र ने कॉपी नहीं करने दिया।']); });
let ac = null; function horn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const n = ac.currentTime, out = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; out.gain.setValueAtTime(0, n); for (const [a, d] of [[0, .32], [.46, .8]]) { out.gain.linearRampToValueAtTime(.13, n + a + .05); out.gain.setValueAtTime(.13, n + a + d - .1); out.gain.linearRampToValueAtTime(0, n + a + d); } for (const q of [311, 370, 466]) { const w = ac.createOscillator(); w.type = 'sawtooth'; w.frequency.value = q; w.connect(lp); w.start(n); w.stop(n + 1.4); } lp.connect(out).connect(ac.destination); } catch { } }
let back; $('#horn').addEventListener('click', () => { horn(); if (isStill()) return; W.flush(); if (!S.gone) { const P = W.place(rects[0]); W.lift(P.x + 64 * P.k, P.y - 80 * P.k, P.k * .95); S.gone = 1; clearTimeout(back); back = setTimeout(() => { S.gone = 0; }, 7000); } kick(); });
$('#start').addEventListener('click', () => go(1, true)); next.addEventListener('click', () => go(cur === 6 ? 0 : cur + 1));
$$('[data-lang]').forEach(e => e.addEventListener('click', () => setLang(e.dataset.lang)));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const i = IDS.indexOf(a.getAttribute('href').slice(1)); if (i >= 0) { e.preventDefault(); go(i); } }));
addEventListener('hashchange', () => { const i = IDS.indexOf(location.hash.slice(1)); if (i >= 0 && i !== cur) go(i); });
addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey || e.target.type === 'range') return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(cur + 1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(cur - 1); } });
let wh = 0, wt = 0; addEventListener('wheel', e => { if (e.ctrlKey || e.target.closest('.scrolls')) return; const n = performance.now(); if (moving || n - wt < 260 && Math.abs(wh) > 900) { wt = n; return; } if (n - wt > 260) wh = 0; wt = n; wh += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(wh) > 60) { go(cur + Math.sign(wh)); wh = 1000; } }, { passive: true });
// drag the land sideways
const stage = $('#stage'); stage.addEventListener('pointerdown', e => { if (e.button || e.target.closest('input,button,a')) return; drag = { x: e.clientX, y: e.clientY, u, id: e.pointerId, n: performance.now(), on: false }; });
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const d = e.clientX - drag.x; if (!drag.on) { if (Math.abs(d) < 8) return; if (Math.abs(e.clientY - drag.y) > Math.abs(d)) { drag = null; return; } drag.on = true; moving = false; root.classList.add('drag'); } if (!isStill()) { u = cl(drag.u - d / W.D * 1.5, -.12, 6.12); kick(); } });
const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = e.clientX - drag.x, on = drag.on, base = Math.round(drag.u); drag = null; root.classList.remove('drag'); if (!on) { if (moving) t0 = performance.now(), from = u; return; } const i = Math.abs(d) > 46 ? base - Math.sign(d) : base; cur = -1; go(cl(i, 0, 6)); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
addEventListener('resize', () => { fit(); kick(); }); document.addEventListener('visibilitychange', kick); calm.addEventListener('change', () => { fit(); kick(); }); new ResizeObserver(() => { fit(); kick(); }).observe($('#p-order'));

// ---------- begin ----------
let l = Q.get('l'); try { l = l || localStorage.getItem('peelabad-l'); } catch { } const h0 = IDS.indexOf(location.hash.slice(1)); cur = goal = Math.max(0, h0); u = cur;
S.bees = beesAt(S.hour); S.open = openAt(S.hour); S.oil = S.cake = S.seed / 200; setLang(l === 'hi' ? 'hi' : 'en'); mark(); root.classList.add('ready');
document.fonts?.load('800 20px "Anek Devanagari"', 'पीला A').then(() => { fit(); kick(); }); document.fonts?.ready.then(() => { fit(); kick(); });
window.__p = { S, W, go, get u() { return u; }, set u(v) { u = v; shift(); kick(); }, rects, kick };
