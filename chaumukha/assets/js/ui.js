// The page: which room is showing, open or shut, the picker, the enquiry. It works without the 3D too, with still pictures.
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement, stage = $('#stage'), show = $('.show'), panel = $('.panel'), wait = $('.wait'), v = '?v=' + root.dataset.v;
  const ids = $$('.room').map((a) => a.dataset.id), art = Object.fromEntries($$('.room').map((a) => [a.dataset.id, a])), name = Object.fromEntries($$('.list a').map((a) => [a.dataset.room, a.textContent]));
  let room = null, open = 0, flat = false, S = null;

  /* ---------- rooms ---------- */
  function paint(id, focus) {
    room = id; open = 0; show.classList.toggle('in', !!id); document.body.classList.toggle('in', !!id); $('.home').hidden = !!id; panel.hidden = !id; for (const k of ids) art[k].hidden = k !== id;
    if (id) { mark(0); const i = ids.indexOf(id), h = i >> 2, a = ids[h * 4 + (i + 3) % 4], b = ids[h * 4 + (i + 1) % 4]; $('#prev').dataset.to = a; $('#nextb').dataset.to = b; $('#prev .n').textContent = name[a]; $('#nextb .n').textContent = name[b]; if (focus) $('h2', art[id]).focus({ preventScroll: true }); }
    $('nav .r').toggleAttribute('aria-current', true); if (flat) still();
  }
  function mark(o) { open = o; for (const b of $$('.switch button', art[room])) b.setAttribute('aria-pressed', String(+b.dataset.open === o)); $('.switch', art[room]).classList.toggle('on', !!o); }
  function go(id, o = {}) { // o.then opens the room once it has come round
    const same = id === room; if (!same) { paint(id, o.focus); S?.show(id); }
    if (o.push && location.hash.slice(1) !== (id || '')) { if (id) location.hash = id; else history.pushState(null, '', location.pathname + location.search); }
    const top = show.getBoundingClientRect().top + scrollY - (innerWidth < 760 ? 0 : 0); if (o.scroll !== false && Math.abs(scrollY - top) > 4) scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (id && o.then) setTimeout(() => { if (room === id && !open) use(1); }, same || flat ? 60 : 1300);
  }
  function use(o) { mark(o); S?.open(!!o); if (flat) still(); }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-room]'); if (a) { e.preventDefault(); go(a.dataset.room || null, { push: true, then: a.dataset.then, focus: true }); return; }
    const b = e.target.closest('[data-open]'); if (b) { use(+b.dataset.open); return; }
    const n = e.target.closest('[data-to]'); if (n) { go(n.dataset.to, { push: true, scroll: false }); return; }
    if (e.target.closest('.ask') && room) { const i = kinds.findIndex((k) => k.near === room); if (i > -1) { $('#f-room').selectedIndex = i; uses(); near(); } }
  });
  addEventListener('keydown', (e) => { if (!room || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || e.altKey || e.ctrlKey || e.metaKey || show.getBoundingClientRect().bottom < 200) return; if (e.key === 'ArrowLeft') $('#prev').click(); else if (e.key === 'ArrowRight') $('#nextb').click(); else if (e.key === 'Escape') go(null, { push: true }); });
  const route = () => { const h = location.hash.slice(1); if (ids.includes(h)) go(h); else if (!h) go(null, { scroll: false }); }; addEventListener('hashchange', route); addEventListener('popstate', route);
  { const h = location.hash.slice(1); if (ids.includes(h)) paint(h); }

  /* ---------- the stage ---------- */
  stage.addEventListener('stage:pick', (e) => go(e.detail, { push: true })); stage.addEventListener('stage:room', (e) => { paint(e.detail); history.replaceState(null, '', '#' + e.detail); });
  const spin = $('#spin'), said = () => { const on = S?.spinning; spin.textContent = on ? 'Stop turning' : 'Let it turn'; };
  spin.onclick = () => { S?.spin(!S.spinning); said(); }; stage.addEventListener('stage:held', () => { said(); stage.classList.add('used'); });
  stage.addEventListener('stage:load', (e) => { wait.textContent = `Setting the stage, room ${e.detail} of 8`; }); stage.addEventListener('stage:ready', () => { wait.hidden = true; show.classList.add('ready'); }); stage.addEventListener('stage:lost', () => noStage());
  function still() { let i = $('.pic', stage); if (!i) { stage.textContent = ''; i = new Image(); i.className = 'pic'; i.alt = ''; stage.append(i); } i.src = 'assets/img/' + (room ? `r-${room}-${open}.webp` : 'whole.webp') + v; }
  function noStage() { if (flat) return; flat = true; S = null; show.classList.add('flat', 'ready'); wait.hidden = true; spin.parentNode.hidden = true; still(); }
  const can = () => { if (/[?&]flat/.test(location.search)) return false; try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } };
  if (!can()) noStage();
  else import(new URL('assets/js/stage.min.js' + v, document.baseURI).href).then(() => { S = window.Stage; if (room) S.show(room); said(); }).catch((e) => { console.error(e); noStage(); });

  /* ---------- enquiry ---------- */
  const kinds = [
    { n: 'one-room flat', near: 'living', u: ['sitting with guests', 'sleeping', 'working from home', 'eating together'] }, { n: 'living room', near: 'living', u: ['sitting with guests', 'guests who stay the night', 'working from home', 'children playing'] }, { n: 'kitchen', near: 'kitchen', u: ['cooking', 'eating', 'storing a month’s food', 'homework near the cook'] }, { n: 'children’s room', near: 'children', u: ['homework', 'two or more beds', 'playing', 'storing toys and books'] }, { n: 'dining room', near: 'dining', u: ['family meals', 'prayer', 'working from home', 'big dinners'] },
    { n: 'café or restaurant', near: 'cafe', u: ['people in twos', 'large groups', 'a counter that sells', 'small events'] }, { n: 'clinic', near: 'clinic', u: ['talking with patients', 'examining', 'waiting', 'keeping records'] }, { n: 'shop', near: 'boutique', u: ['showing stock', 'trying things on', 'billing and packing', 'keeping more stock'] }, { n: 'office', near: 'office', u: ['meetings', 'presentations', 'quiet work', 'lunch'] }];
  const R = $('#f-room'), A = $('#f-one'), B = $('#f-two'), plain = $('#plain'), sent = $('#sent'); R.innerHTML = kinds.map((k) => `<option>${k.n}</option>`).join('');
  const fill = (s, L, i) => { s.innerHTML = L.map((x) => `<option>${x}</option>`).join(''); s.selectedIndex = i; };
  function uses() { const k = kinds[R.selectedIndex]; fill(A, k.u, 0); fill(B, k.u, 1); }
  function near() { const k = kinds[R.selectedIndex].near, p = $('#near'); p.textContent = 'Closest on our stage: '; const a = document.createElement('a'); a.href = '#' + k; a.dataset.room = k; a.dataset.then = '1'; a.textContent = $('h2', art[k]).textContent; p.append(a); }
  const stale = () => { plain.hidden = true; sent.textContent = ''; };
  R.onchange = () => { uses(); near(); }; A.onchange = () => { if (A.value === B.value) B.selectedIndex = (A.selectedIndex + 1) % B.length; }; B.onchange = () => { if (A.value === B.value) A.selectedIndex = (B.selectedIndex + 1) % A.length; };
  $('#form').addEventListener('input', stale); uses(); near();
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault(); const g = (i) => $('#f-' + i).value.trim(), miss = [['name', 'your name'], ['phone', 'your phone number'], ['city', 'your city']].filter(([i]) => !g(i)); const L = parseInt(g('l'), 10), W = parseInt(g('w'), 10);
    if (miss.length || !(L > 0) || !(W > 0)) { plain.hidden = true; sent.textContent = 'Please add ' + (miss.length ? miss.map((m) => m[1]).join(' and ') : 'the size of the room') + '.'; $('#f-' + (miss.length ? miss[0][0] : L > 0 ? 'w' : 'l')).focus(); return; }
    const k = R.value; plain.value = `Hello Chaumukha,\n\nI have ${/^[aeio]/.test(k) ? 'an' : 'a'} ${k} in ${g('city')}, about ${L} by ${W} feet. It has to be for ${A.value} and also for ${B.value}.\n\nPlease call me on ${g('phone')}.\n${g('name')}`; plain.hidden = false;
    const ok = () => { sent.textContent = 'Copied. This is a sample, so nothing was sent.'; }, no = () => { sent.textContent = 'Please copy it from the box below. Nothing was sent.'; plain.focus(); plain.select(); };
    try { navigator.clipboard.writeText(plain.value).then(ok, no); } catch (err) { no(); }
  });
  document.querySelector('.line select').addEventListener('change', stale);
})();
