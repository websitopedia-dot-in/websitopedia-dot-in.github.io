// The page around the lift: which floor is on, what is chosen there, the language, and the small helpers below. It works without the 3D too, with still pictures.
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement, body = document.body, lift = $('#lift'), ride = $('#ride'), led = $('.led'), v = '?v=' + root.dataset.v;
  const keys = $$('.keys a').sort((a, b) => a.dataset.go - b.dataset.go), ids = keys.map((a) => a.hash.slice(1)), mark = ['G', '1', '2', '3', '4', '5'], rooms = ['arrive', 'doctors', 'theatre', 'ward', 'baby', 'roof'], states = [0, 0, 0, 0, 0, 0];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), te = () => root.dataset.lang === 'te', say = (a, b) => (te() ? b : a);
  let floor = 0, flat = false, L = null;

  /* ---------- floors ---------- */
  function show(n) {
    floor = n; body.dataset.floor = n; for (const e of $$('[data-f]')) e.hidden = +e.dataset.f !== n; keys.forEach((k, i) => { if (i === n) k.setAttribute('aria-current', 'true'); else k.removeAttribute('aria-current'); });
    if (flat) still();
  }
  function go(n, o = {}) {
    const was = floor; if (o.push && location.hash.slice(1) !== ids[n]) history.pushState(null, '', '#' + ids[n]);
    if (scrollY > 4 && o.scroll !== false) scrollTo({ top: 0, behavior: calm.matches || scrollY > 2200 ? 'auto' : 'smooth' });
    if (n === was && !o.force) return; led.className = 'led ' + (n > was ? 'up' : n < was ? 'dn' : ''); show(n); if (flat || !L) { led.lastChild.textContent = mark[n]; led.className = 'led'; } L?.go(n); if (o.focus) $(`.notice [data-f="${n}"] h2`).focus({ preventScroll: true });
  }
  function choose(n) { // one of the buttons on a floor
    states[floor] = n; const a = $(`.notice [data-f="${floor}"]`); for (const b of $$('[data-state]', a)) b.setAttribute('aria-pressed', String(+b.dataset.state === n)); for (const p of $$('.cap p', a)) p.hidden = +p.dataset.n !== n; L?.state(n); if (flat) still(); if (floor === 1) dept(n, true);
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(+g.dataset.go, { push: true, focus: !g.closest('.keys') }); return; }
    const s = e.target.closest('[data-state]'); if (s) { choose(+s.dataset.state); return; }
    const d = e.target.closest('.down a'); if (d) { e.preventDefault(); $('#more').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }
  });
  const route = () => { const n = ids.indexOf(location.hash.slice(1)); if (n > -1 && n !== floor) go(n); else if (!location.hash && floor) go(0); }; addEventListener('hashchange', route); addEventListener('popstate', route);

  /* ---------- the lift ---------- */
  lift.addEventListener('lift:pass', (e) => { led.lastChild.textContent = mark[e.detail]; });
  lift.addEventListener('lift:open', () => { led.className = 'led'; led.lastChild.textContent = mark[L.floor]; ride.classList.add('ready'); });
  lift.addEventListener('lift:lost', () => noLift());
  function still() { const d = $('#door'); let i = $('img', d); if (!i) { i = new Image(); i.alt = ''; d.append(i); } i.src = `assets/img/s-${rooms[floor]}-${states[floor]}.webp${v}`; }
  function noLift() { if (flat) return; flat = true; L = null; lift.textContent = ''; ride.classList.add('flat', 'ready'); $('.wait').hidden = true; led.className = 'led'; led.lastChild.textContent = mark[floor]; still(); }
  const can = () => { if (/[?&]flat/.test(location.search)) return false; try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } };
  { const n = ids.indexOf(location.hash.slice(1)); show(n > -1 ? n : 0); led.lastChild.textContent = mark[floor]; if ('scrollRestoration' in history && n > -1) { history.scrollRestoration = 'manual'; requestAnimationFrame(() => scrollTo(0, 0)); } }
  if (!can()) noLift(); else import(new URL('assets/js/lift.min.js' + v, document.baseURI).href).then(() => { L = window.Lift; L.begin(floor); }).catch((e) => { console.error(e); noLift(); });

  /* ---------- small helpers ---------- */
  const copy = (text, out) => { const ok = () => { out.textContent = say('Copied', 'కాపీ అయింది'); }, no = () => { out.textContent = say('Could not copy here', 'ఇక్కడ కాపీ కాలేదు'); }; try { navigator.clipboard.writeText(text).then(ok, no); } catch (e) { no(); } };
  const word = (e) => $(te() ? '.te' : '.en', e).textContent, loc = () => (te() ? 'te-IN' : 'en-IN');

  // the doctor's slip
  const D = $('#b-dept'), Y = $('#b-day'), C = $('#b-time'), days = [], times = [[9, 30], [10, 0], [10, 30], [11, 0], [17, 0], [17, 30], [18, 0]]; let day = 0, time = 1, room = 0;
  { const t = new Date(); for (let i = 1; days.length < 5; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i); if (d.getDay()) days.push(d); } }
  const clock = ([h, m]) => (te() ? `${h < 12 ? 'ఉదయం' : 'సాయంత్రం'} ` : '') + `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}` + (te() ? '' : h < 12 ? ' AM' : ' PM');
  function chips() { Y.innerHTML = days.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })}</button>`).join(''); C.innerHTML = times.map((t, i) => `<button type="button" data-time="${i}" aria-pressed="${i === time}">${clock(t)}</button>`).join(''); }
  const press = (box, i) => $$('button', box).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  function slip() { const n = $('#b-name').value.trim(), w = $('#b-with').value.trim(); $('#s-dept').textContent = word($$('button', D)[room]) + say(`, room ${room + 1}`, `, గది ${room + 1}`); $('#s-when').textContent = days[day].toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + clock(times[time]); $('#s-name').textContent = say('Patient: ', 'రోగి: ') + (n || '…'); $('#s-with').textContent = say('With them: ', 'తోడు: ') + (w || '…'); $('#slipsaid').textContent = ''; }
  function dept(n, from3d) { room = n; press(D, n); slip(); if (!from3d && states[1] !== n) choose(n); }
  $('#book').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.dept) dept(+b.dataset.dept); if (b.dataset.day) { day = +b.dataset.day; press(Y, day); slip(); } if (b.dataset.time) { time = +b.dataset.time; press(C, time); slip(); } });
  $('#book').addEventListener('input', slip); $('#book').addEventListener('submit', (e) => e.preventDefault());
  $('#copyslip').onclick = () => copy([say('Chentha Hospital', 'చెంత హాస్పిటల్'), ...['#s-dept', '#s-when', '#s-name', '#s-with'].map((q) => $(q).textContent), say('Sample slip, not a booking', 'నమూనా చీటీ, బుకింగ్ కాదు')].join('\n'), $('#slipsaid'));

  // questions before an operation
  const picked = () => $$('#asks label').filter((l) => $('input', l).checked).map(word);
  function asks() { const L = picked(); $('#asklist').innerHTML = ''; for (const t of L.length ? L : [say('Tick a question and it is written here.', 'ప్రశ్నను టిక్ చేస్తే ఇక్కడ రాస్తుంది.')]) { const li = document.createElement('li'); li.textContent = t; $('#asklist').append(li); } $('#asksaid').textContent = ''; $('#copyask').disabled = !L.length; }
  $('#asks').addEventListener('change', asks); $('#copyask').onclick = () => copy(picked().map((t, i) => `${i + 1}. ${t}`).join('\n'), $('#asksaid'));

  // the bag
  const packs = $$('.pack'); function bag() { const n = packs.filter((p) => p.checked).length; $('#bagfill').style.height = n / packs.length * 100 + '%'; $('#bagsaid').textContent = n === packs.length ? say('All packed. Both of you are ready.', 'అన్నీ సర్దేశారు. ఇద్దరూ సిద్ధం.') : n ? say(`${n} of ${packs.length} packed`, `${packs.length}లో ${n} సర్దారు`) : say('The bag is empty', 'సంచి ఖాళీగా ఉంది'); }
  packs.forEach((p) => p.addEventListener('change', bag));

  // the baby's first dates
  const born = $('#born'), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  { const t = new Date(); born.max = iso(t); born.value = iso(t); }
  const PLAN = [[0, ['At birth', 'పుట్టగానే'], ['BCG, hepatitis B and oral polio', 'బీసీజీ, హెపటైటిస్ బి, పోలియో చుక్కలు']], [21, ['Last free day to register the birth', 'జననం ఉచితంగా నమోదుకు చివరి రోజు']], [42, ['6 weeks', '6 వారాలు'], ['first round: pentavalent, polio, rotavirus, pneumococcal', 'మొదటి విడత: పెంటావాలెంట్, పోలియో, రోటావైరస్, న్యుమోకాకల్']], [70, ['10 weeks', '10 వారాలు'], ['second round: pentavalent, polio, rotavirus', 'రెండో విడత: పెంటావాలెంట్, పోలియో, రోటావైరస్']], [98, ['14 weeks', '14 వారాలు'], ['third round, with the second pneumococcal', 'మూడో విడత, న్యుమోకాకల్ రెండో డోసుతో']]];
  function dates() { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(born.value), O = $('#dates'); O.innerHTML = ''; if (!m) return; for (const [n, a, b] of PLAN) { const d = new Date(+m[1], +m[2] - 1, +m[3] + n), li = document.createElement('li'), t = document.createElement('b'), p = document.createElement('span'); t.textContent = d.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }); p.textContent = say(...a) + (b ? (n ? ', ' : ': ') + say(...b) : ''); li.append(t, p); O.append(li); } }
  born.addEventListener('input', dates); born.addEventListener('change', dates);

  /* ---------- language ---------- */
  function lang(l) { root.dataset.lang = root.lang = l; try { localStorage.setItem('chentha-lang', l); } catch (e) {} chips(); slip(); asks(); bag(); dates(); L?.size(); }
  $('#lang').onclick = () => lang(te() ? 'en' : 'te'); let l = 'en'; try { l = localStorage.getItem('chentha-lang') || 'en'; } catch (e) {} if (/[?&]lang=te/.test(location.search)) l = 'te'; lang(l === 'te' ? 'te' : 'en');
})();
