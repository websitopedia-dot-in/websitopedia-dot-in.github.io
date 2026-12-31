// Melakuva: the hour, the pictures and the words of the five pages.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, main = $('#main');
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => matchMedia('(max-width:760px)').matches, te = () => root.lang === 'te';
const press = (all, b) => all.forEach((x) => x.setAttribute('aria-pressed', x === b));
const ease = (k) => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
let off = [], page = 'home', talk = []; // off: what to stop when the page changes; talk: what to say again when the language changes
const until = (f) => off.push(f);
function run(ms, step, end) { // one movement from 0 to 1; returns a way to stop it
  if (calm() || ms <= 0) { step(1); end && end(); return () => {}; }
  let t0, id, live = true; const f = (t) => { if (!live) return; t0 ??= t; const k = Math.min(1, (t - t0) / ms); step(k); if (k < 1) id = requestAnimationFrame(f); else end && end(); }; id = requestAnimationFrame(f); return () => { live = false; cancelAnimationFrame(id); };
}
const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { return null; } };
function words(h) { // 14.5 -> 2:30 PM
  const m = Math.round(((h % 24) + 24) % 24 * 4) * 15 % 1440, H = Math.floor(m / 60), M = String(m % 60).padStart(2, '0'), q = H % 12 || 12;
  return te() ? `${H < 4 ? 'రాత్రి' : H < 12 ? 'ఉదయం' : H < 16 ? 'మధ్యాహ్నం' : H < 19 ? 'సాయంత్రం' : 'రాత్రి'} ${q}:${M}` : `${q}:${M} ${H < 12 ? 'AM' : 'PM'}`;
}
// the clock beside the title turns from the hour of the page before
let hand = null, stopHand = () => {};
function clock(to, from) {
  const el = $('.hour', main); if (!el) return; const hh = $('.hh', el), mm = $('.mh2', el);
  const put = (h) => { hand = h; hh.style.transform = `rotate(${h * 30}deg)`; mm.style.transform = `rotate(${h * 360}deg)`; };
  from ??= hand; stopHand(); if (from === null) { put(to); return; }
  while (to - from > 12 && from < to) from += 24; while (from - to > 12) from -= 24; stopHand = run(Math.min(1500, 500 + Math.abs(to - from) * 160), (k) => put(from + (to - from) * ease(k)));
}
const PAGES = {
  home() {
    const box = $('#day'), svg = $('#front'), F = Front(svg, box), rng = $('#hour'), out = $('#clock'), pre = $$('[data-go]', box), play = $('#play'), rows = $$('.chart li'), ln = $('.line i'); let h = 0, stop = () => {}, playing = false;
    const fit = () => svg.setAttribute('viewBox', small() ? '570 116 700 500' : innerWidth < 1100 ? '250 60 1050 596' : '0 0 1400 656');
    const put = (v, moving) => {
      h = ((v % 24) + 24) % 24; F.set(h, moving); const w = words(h); out.textContent = w; $$('.at').forEach((a) => { a.textContent = w; }); if (document.activeElement !== rng || playing || moving) rng.value = Math.round(h * 4) / 4; rng.setAttribute('aria-valuetext', w);
      $$('[data-say]').forEach((s) => { const [a, b] = s.dataset.say.split('-').map(Number); s.hidden = !(h >= a && h < b); }); if (!moving) press(pre, pre.find((b) => +b.dataset.go === h)); ln.style.left = h / .24 + '%';
      rows.forEach((r) => { const s = r.dataset.open.split(',').map((x) => x.split('-').map(Number)), i = s.findIndex(([a, b]) => h >= a && h < b), all = s[0][1] - s[0][0] === 24; r.className = i < 0 ? 'no' : 'yes'; $$('.bar i', r).forEach((b, n) => b.classList.toggle('now', n === i)); const nx = (s.find(([a]) => a > h) || s[0])[0], hr = words(nx).replace(':00', ''); $('.is', r).textContent = i >= 0 ? (all ? (te() ? 'ఎప్పుడూ' : 'Always') : te() ? 'తెరిచి ఉంది' : 'Open') : te() ? `${hr}కు తెరుస్తారు` : `Opens at ${hr}`; });
    };
    const halt = () => { stop(); playing = false; play.setAttribute('aria-pressed', false); };
    const go = (to, ms) => { halt(); const a = h, d = ((to - a) % 24 + 24) % 24; if (!d) { put(to); return; } press(pre, pre.find((b) => +b.dataset.go === to)); stop = run(ms ?? 900 + d * 170, (k) => put(a + d * ease(k), k < 1), () => put(to)); };
    pre.forEach((b) => b.addEventListener('click', () => go(+b.dataset.go)));
    rng.addEventListener('input', () => { halt(); put(+rng.value, true); clearTimeout(rng.t); rng.t = setTimeout(() => put(+rng.value), 220); });
    play.addEventListener('click', () => { if (playing) { halt(); put(Math.round(h * 4) / 4); return; } halt(); playing = true; play.setAttribute('aria-pressed', true); const a = h; stop = run(36000, (k) => put(a + 24 * k, k < 1), () => { halt(); put(Math.round(h * 4) / 4); }); if (calm()) halt(); });
    $('#chart').addEventListener('click', (e) => { const r = $('.line').getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x >= 0 && x <= 1) go(Math.min(23.75, Math.round(x * 96) / 4)); });
    fit(); const rs = () => { fit(); F.set(h); }; addEventListener('resize', rs); until(() => { removeEventListener('resize', rs); halt(); });
    // opens at the visitor's own hour, coming up to it from three hours before
    const d = new Date(), q = new URLSearchParams(location.search).get('at'), now = q !== null ? +q : Math.floor((d.getHours() + d.getMinutes() / 60) * 4) / 4; put(now - 3); go(now, 2600); talk.push(() => put(h));
  },
  departments() {
    const st = $('#stage'), chips = $$('[data-dep]'), hold = $('#hold'), wire = $('#wire'), dot = $('#wire-dot');
    const SPOT = { heart: [130, 170], lungs: [92, 160], stomach: [134, 210], knee: [148, 350], kidney: [146, 228], ear: [152, 58], baby: [142, 214], child: [120, 334] };
    const show = (k, first) => {
      press(chips, chips.find((b) => b.dataset.dep === k)); $$('.dep').forEach((d) => { d.hidden = d.id !== 'dep-' + k; }); $$('.lens', st).forEach((l) => l.classList.toggle('on', l.dataset.lens === k)); $$('.org', st).forEach((o) => o.classList.toggle('on', o.dataset.org === k));
      const fig = k === 'baby' || k === 'child' ? k : 'adult'; $$('.fig', st).forEach((f) => f.classList.toggle('on', f.dataset.fig === fig));
      const [x, y] = SPOT[k], a = Math.atan2(y - 238, x - 436), X = 436 + 195 * Math.cos(a), Y = 238 + 195 * Math.sin(a); wire.setAttribute('d', `M${x} ${y}L${X.toFixed(1)} ${Y.toFixed(1)}`); dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      const n = Math.hypot(X - x, Y - y); wire.style.strokeDasharray = n; stop(); stop = run(first ? 0 : 420, (q) => { wire.style.strokeDashoffset = n * (1 - q); });
      if (st.setCurrentTime) { st.setCurrentTime(calm() ? 6.5 : 0); if (!calm() && hold.getAttribute('aria-pressed') !== 'true') st.unpauseAnimations(); }
      if (hold.getAttribute('aria-pressed') === 'true') { st.setCurrentTime(3); }
    }; let stop = () => {};
    chips.forEach((b) => b.addEventListener('click', () => show(b.dataset.dep)));
    hold.addEventListener('click', () => { const on = hold.getAttribute('aria-pressed') !== 'true'; hold.setAttribute('aria-pressed', on); st.classList.toggle('paused', on); on ? st.pauseAnimations() : st.unpauseAnimations(); });
    if (calm()) { st.pauseAnimations(); hold.hidden = true; } show('heart', true);
    const days = $$('[data-day]'), half = $$('[data-half]'), rows = $$('#board li'); let day = 0, part = 'am';
    const board = () => rows.forEach((r, i) => { r.style.setProperty('--i', i); $('u', r).style.transitionDelay = i * 45 + 'ms'; r.classList.toggle('isin', r.dataset[part].includes(day)); const v = r.classList.contains('isin'); $('.in', r).setAttribute('aria-hidden', !v); $('.out', r).setAttribute('aria-hidden', v); });
    days.forEach((b) => b.addEventListener('click', () => { day = b.dataset.day; press(days, b); $('#sunday').hidden = day !== '6'; board(); })); half.forEach((b) => b.addEventListener('click', () => { part = b.dataset.half; press(half, b); board(); })); board();
  },
  emergency() {
    const rd = $('#road'), bs = $$('[data-step]', $('.steps')), tell = $$('.night [data-tell]'), X = [0, 20, 40, 190, 190, 640]; let n = 1, x = 20, stop = () => {};
    const cam = (v) => { x = v; rd.setAttribute('viewBox', `${v.toFixed(1)} 20 560 440`); };
    const fit = () => { stop(); small() ? cam(X[n]) : rd.setAttribute('viewBox', '0 0 1200 470'); };
    const show = (k) => { const same = k === n; n = k; if (same) { rd.style.setProperty('--r', 1); } rd.dataset.step = k; press(bs, bs[k - 1]); tell.forEach((p) => { p.hidden = +p.dataset.tell !== k; }); if (small()) { const a = x, d = X[k] - x; stop(); stop = run(d ? (k === 5 ? 1900 : 900) : 0, (q) => cam(a + d * ease(q))); } };
    bs.forEach((b) => b.addEventListener('click', () => show(+b.dataset.step))); fit(); addEventListener('resize', fit); until(() => { removeEventListener('resize', fit); stop(); });
    // the line: red before yellow before green, and first come first within a colour
    const all = {}; $$('.qp').forEach((e) => { all[e.dataset.p] = e; }); const RANK = { r: 0, y: 1, g: 2 }, spare = { r: ['r0', 'r1'], y: ['y0', 'y1', 'q2'], g: ['g0', 'g1', 'q0', 'q1'] }, slot = (i) => 150 + i * 74, FULL = 6; let q = ['q2', 'q0', 'q1'], busy = false, last;
    const kind = (p) => all[p].dataset.k, say = (en, t) => { last = [en, t]; $('#said').textContent = te() ? t : en; };
    const place = () => { q.forEach((p, i) => { all[p].style.transform = `translateX(${slot(i)}px)`; all[p].style.opacity = 1; $('.tn', all[p]).textContent = i + 1; }); const free = (k) => spare[k].some((p) => !q.includes(p)); $$('[data-new]').forEach((b) => { b.disabled = busy || q.length >= FULL || !free(b.dataset.new); }); $('#next').disabled = busy || !q.length; };
    Object.entries(all).forEach(([p, e]) => { if (!q.includes(p)) { e.style.transform = 'translateX(720px)'; e.style.opacity = 0; } });
    const walk = (ps, ms) => { ps.forEach((p) => all[p].classList.add('go')); setTimeout(() => ps.forEach((p) => all[p].classList.remove('go')), ms); };
    const wait = (ms) => new Promise((r) => { const t = setTimeout(r, calm() ? 0 : ms); until(() => clearTimeout(t)); });
    $$('[data-new]').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.new, p = spare[k].find((s) => !q.includes(s)), e = all[p]; busy = true; const at = q.filter((z) => RANK[kind(z)] <= RANK[k]).length, back = q.length - at;
      e.style.transition = 'none'; e.classList.add('new'); e.style.transform = 'translateX(720px)'; e.getBoundingClientRect(); e.style.transition = ''; place(); e.style.opacity = 1; e.style.transform = 'translateX(546px)'; walk([p], 900); say('The nurse looks at them first.', 'ముందు నర్సు వారిని చూస్తారు.');
      await wait(950); $('.tn', e).textContent = at + 1; q.slice(at).forEach((z, i) => { $('.tn', all[z]).textContent = at + 2 + i; }); e.classList.remove('new'); await wait(650); const moved = q.slice(at); q.splice(at, 0, p); busy = false; walk([p, ...moved], 900); place(); const c = { r: ['Red', 'ఎరుపు'], y: ['Yellow', 'పసుపు'], g: ['Green', 'ఆకుపచ్చ'] }[k];
      say(back ? `${c[0]} tag. ${at ? 'They go to number ' + (at + 1) : 'They go to the front'}, and ${back} ${back > 1 ? 'people wait' : 'person waits'} a little longer.` : `${c[0]} tag. They wait at number ${at + 1}, behind the others.`, back ? `${c[1]} గుర్తు. ${at + 1}వ స్థానానికి వెళ్తారు. ${back === 1 ? 'ఒకరు' : back + ' మంది'} మరికాస్త ఆగుతారు.` : `${c[1]} గుర్తు. అందరి తర్వాత ${at + 1}వ స్థానంలో ఆగుతారు.`);
    }));
    $('#next').addEventListener('click', async () => { const p = q.shift(), e = all[p]; busy = true; walk([p, ...q], 900); e.style.transform = 'translateX(70px)'; e.style.opacity = 0; place(); const n = q.length; say(n ? `Number 1 goes in. ${n} still waiting.` : 'Nobody is waiting now.', n ? `ఒకటో వారు లోపలికి వెళ్లారు. ఇంకా ${n === 1 ? 'ఒకరు' : n + ' మంది'} ఆగుతున్నారు.` : 'ఇప్పుడు ఎవరూ ఆగడం లేదు.'); await wait(950); e.style.transition = 'none'; e.style.transform = 'translateX(720px)'; e.getBoundingClientRect(); e.style.transition = ''; busy = false; place(); });
    place(); talk.push(() => { if (last) say(...last); });
  },
  stay() {
    const wd = $('#ward'), bs = $$('[data-stage]'), tell = $$('.bedside [data-tell]'), hr = $('.hour b'); 
    bs.forEach((b) => b.addEventListener('click', () => { const k = b.dataset.stage; press(bs, b); wd.dataset.step = k; tell.forEach((d) => { d.hidden = d.dataset.tell !== k; }); hr.innerHTML = $('em', b).innerHTML; const from = hand; stopHand(); clock(+b.dataset.h, from > +b.dataset.h ? +b.dataset.h - 5 : Math.max(from, +b.dataset.h - 9)); }));
    // the file goes from table to table
    const box = $('#desks'), fo = $('#folder'), li = $$('li', box), pays = $$('[data-pay]'); let pay = 'self', at = -1, timer, arrive, seen = false;
    const list = () => li.filter((l) => pay === 'ins' || l.dataset.desk !== 'ins');
    const spot = (l) => { const s = $('svg', l), a = box.getBoundingClientRect(), b = s.getBoundingClientRect(); return [b.left - a.left + b.width / 2, b.bottom - a.top + (small() ? -5 : 10)]; };
    const put = (i, jump) => { const L = list(), [x, y] = spot(L[Math.max(0, i)]); fo.style.transition = jump ? 'none' : 'transform .8s cubic-bezier(.45,.05,.3,1)'; fo.style.transform = `translate(${x}px,${y}px)`; li.forEach((l) => { const n = L.indexOf(l); l.classList.toggle('off', n < 0); l.classList.toggle('done', n >= 0 && n < i + (jump || i === 0)); }); if (!jump && i > 0) arrive = setTimeout(() => list()[i].classList.add('done'), 780); };
    const start = () => { clearTimeout(timer); clearTimeout(arrive); at = -1; put(-1, true); if (calm()) { at = list().length - 1; put(at, true); return; } const next = () => { at++; put(at); if (at < list().length - 1) timer = setTimeout(next, list()[at].dataset.desk === 'ins' ? 2600 : 1500); }; timer = setTimeout(next, 700); };
    pays.forEach((b) => b.addEventListener('click', () => { pay = b.dataset.pay; press(pays, b); $('#pay-self').hidden = pay !== 'self'; $('#pay-ins').hidden = pay !== 'ins'; seen = true; start(); }));
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !seen) { seen = true; start(); } }, { threshold: .35 }); io.observe(box); put(-1, true); const rs = () => put(at, true); addEventListener('resize', rs); document.fonts && document.fonts.ready.then(() => { if (!seen) rs(); }); until(() => { io.disconnect(); clearTimeout(timer); clearTimeout(arrive); removeEventListener('resize', rs); }); talk.push(rs);
  },
  visit() {
    const tn = $('#town'), bs = $$('button[data-way]'), tell = $$('.road-in [data-tell]'), mv = $('#mover'); let stop = () => {};
    const show = (k, first) => {
      // the clock and the ground go to night with the last choice, and come back with the others
      const late = k === 'night'; $$('.hour [data-clock]').forEach((b) => { b.hidden = (b.dataset.clock === 'night') !== late; }); $('.road-in').classList.toggle('late', late);
      if (!first) { const to = late ? 22.5 : 8.5; let d = (((to - hand) % 12) + 12) % 12; if (d > 6) d -= 12; clock(to, to - d); store('melakuva-hour', to); }
      press(bs, bs.find((b) => b.dataset.way === k)); tell.forEach((p) => { p.hidden = p.dataset.tell !== k; }); $$('.way', tn).forEach((w) => w.classList.toggle('on', w.dataset.way === k)); $$('[data-ico]', mv).forEach((i) => i.classList.toggle('on', i.dataset.ico === k)); tn.classList.toggle('night', k === 'night'); $$('.gates rect', tn).forEach((g) => g.classList.remove('open'));
      const p = $(`.way[data-way=${k}] .wy1`, tn), n = p.getTotalLength(); p.style.strokeDasharray = n; const put = (q) => { const o = p.getPointAtLength(n * q); mv.setAttribute('transform', `translate(${o.x.toFixed(1)} ${o.y.toFixed(1)})`); p.style.strokeDashoffset = n * (1 - q); }; put(0); stop(); stop = run(900 + n * 2.4, (q) => put(ease(q)), () => $(k === 'night' ? '.g-em' : k === 'car' ? '.g-none, .g-main' : '.g-main', tn).classList.add('open'));
    };
    bs.forEach((b) => b.addEventListener('click', () => show(b.dataset.way))); until(() => stop()); show('bus', true);
    // the message
    const f = $('#ask'), pick = { who: 0, when: 0, part: 0 }, dep = $('#a-dep'), nm = $('#a-name'), bub = $('#bub'), sent = $('#sent');
    const T = { en: { who: ['me', 'my mother or father', 'my child'], when: ['tomorrow', 'this week', 'next week'], part: ['in the morning', 'in the evening'] }, te: { who: ['నాకు', 'మా అమ్మకు లేదా నాన్నకు', 'మా బిడ్డకు'], when: ['రేపు', 'ఈ వారం', 'వచ్చే వారం'], part: ['ఉదయం', 'సాయంత్రం'] } };
    const text = () => { const L = T[te() ? 'te' : 'en'], o = dep.selectedOptions[0].dataset[te() ? 'te' : 'en'], a = nm.value.trim(); return te() ? `నమస్తే${a ? `, నా పేరు ${a}` : ''}. ${L.who[pick.who]} ${o}లో డాక్టరును చూడాలి. ${L.when[pick.when]} ${L.part[pick.part]} సమయం ఉందా?` : `Hello${a ? `, my name is ${a}` : ''}. I would like a time for ${L.who[pick.who]} at ${o} ${L.when[pick.when]} ${L.part[pick.part]}. Is there one?`; };
    const put = () => { bub.textContent = text(); sent.textContent = ''; };
    ['who', 'when', 'part'].forEach((k) => { const g = $$(`[data-${k}]`, f); g.forEach((b) => b.addEventListener('click', () => { pick[k] = +b.dataset[k]; press(g, b); put(); })); }); dep.addEventListener('change', put); nm.addEventListener('input', put);
    f.addEventListener('submit', (e) => { e.preventDefault(); const ok = () => { sent.textContent = te() ? 'కాపీ అయింది. వాట్సాప్‌లో పేస్ట్ చేయండి.' : 'Copied. Paste it into WhatsApp.'; }, no = () => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(bub); s.removeAllRanges(); s.addRange(r); sent.textContent = te() ? 'మెసేజ్ ఎంచుకున్నాం. ఇప్పుడు కాపీ చేయండి.' : 'The message is selected. Copy it now.'; }; try { navigator.clipboard.writeText(text()).then(ok, no); } catch { no(); } });
    const names = () => { $$('option', dep).forEach((o) => { o.textContent = o.dataset[te() ? 'te' : 'en']; }); put(); }; names(); talk.push(names);
  },
};
function labels() { $$('[data-te][aria-label]').forEach((e) => e.setAttribute('aria-label', e.dataset[te() ? 'te' : 'en'])); }
function open(k) {
  off.forEach((f) => f()); off = []; talk = []; page = k; const el = $('.hour', main), h = el && +el.dataset.hour, was = store('melakuva-hour'); hand = was === null || was === undefined ? null : +was;
  PAGES[k](); if (el) clock(h, hand ?? h - 5); store('melakuva-hour', el ? h : new Date().getHours()); labels();
}
$('#lang').addEventListener('click', () => { root.lang = te() ? 'en' : 'te'; try { localStorage.setItem('melakuva-lang', root.lang); } catch { /* fine without */ } labels(); talk.forEach((f) => f()); });
if (document.body.hasAttribute('data-preview')) {
  // the private preview holds the five pages in one file and moves between them by #name
  let now = 'home';
  const go = () => { const id = location.hash.slice(1); if (id === 'main') { main.focus(); return; } const k = PAGES[id] ? id : 'home'; if (k === now) return; now = k; main.replaceChildren($('#pg-' + k).content.cloneNode(true)); document.body.dataset.page = k; $$('header nav a').forEach((a) => a.dataset.nav === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); open(k); scrollTo(0, 0); };
  addEventListener('hashchange', go); const id = location.hash.slice(1); if (PAGES[id] && id !== 'home') go(); else open('home');
} else open(document.body.dataset.page);
}
