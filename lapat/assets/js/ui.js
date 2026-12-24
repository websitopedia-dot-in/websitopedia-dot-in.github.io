/* Lapat (sample): the four fires, the momo, rice and noodles, the menu with its
   table, the order message and the walk down the lane. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const rmq = matchMedia('(prefers-reduced-motion: reduce)');
  const group = (box, f) => box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) f(b.dataset.v, b); });

  // links
  const menuBtn = $('.menu-btn'), links = $('#links');
  menuBtn.addEventListener('click', () => { const o = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  /* ---------- the four fires ---------- */
  const FIRE = {
    all: 'Four fires, four speeds. Tap one to go and stand next to it.',
    steam: 'In a hurry? Not this one. The momos stay under the lid for the full twelve minutes, or the skin sticks.',
    wok: 'Noodles, fried rice, chilli paneer. The flame has to climb over the edge of the wok. That is where the smoky taste comes from.',
    coal: 'Paneer, chaap, mushrooms and momos on skewers. They come out black at the corners, as they should.',
    slow: 'Black dal goes on at closing time and sits on the smallest flame until lunch. Butter and cream come at the end.',
  };
  const line = $('#line'), fires = $('#fires .fires-row');
  group(fires, (v) => { const s = line.dataset.st === v ? 'all' : v; line.dataset.st = s; press(fires, s); $('#fire-text').textContent = FIRE[s]; changed(); });

  /* ---------- the menu ---------- */
  // [id, English, Hindi, veg?, half, full, picture]
  const MENU = [
    ['Momos', 'मोमो', 'half 5, full 9', [
      ['ms-v', 'Steamed momo, vegetable', 'वेज स्टीम मोमो', 1, 50, 90, 'momo:steam'], ['ms-p', 'Steamed momo, paneer', 'पनीर स्टीम मोमो', 1, 60, 110, 'momo:steam'], ['ms-c', 'Steamed momo, chicken', 'चिकन स्टीम मोमो', 0, 60, 110, 'momo:steam'],
      ['mo-v', 'Fried momo, vegetable', 'वेज फ्राइड मोमो', 1, 60, 100, 'momo:oil'], ['mo-p', 'Fried momo, paneer', 'पनीर फ्राइड मोमो', 1, 70, 120, 'momo:oil'], ['mo-c', 'Fried momo, chicken', 'चिकन फ्राइड मोमो', 0, 70, 120, 'momo:oil'],
      ['mc-v', 'Tandoori momo, vegetable', 'वेज तंदूरी मोमो', 1, 0, 160, 'momo:coal'], ['mc-p', 'Tandoori momo, paneer', 'पनीर तंदूरी मोमो', 1, 0, 190, 'momo:coal'], ['mc-c', 'Tandoori momo, chicken', 'चिकन तंदूरी मोमो', 0, 0, 190, 'momo:coal'],
      ['mh-v', 'Chilli momo, vegetable', 'वेज चिली मोमो', 1, 0, 160, 'momo:chilli'], ['mh-p', 'Chilli momo, paneer', 'पनीर चिली मोमो', 1, 0, 180, 'momo:chilli'], ['mh-c', 'Chilli momo, chicken', 'चिकन चिली मोमो', 0, 0, 180, 'momo:chilli'],
    ]],
    ['Bowls', 'सूप और थुकपा', 'one size', [
      ['so-h', 'Hot and sour soup', 'हॉट एंड सॉर सूप', 1, 0, 90, 'soup:sour'], ['so-m', 'Chicken manchow soup', 'चिकन मनचाऊ सूप', 0, 0, 120, 'soup:dark'], ['th-v', 'Vegetable thukpa', 'वेज थुकपा', 1, 0, 150, 'thukpa:veg'], ['th-c', 'Chicken thukpa', 'चिकन थुकपा', 0, 0, 170, 'thukpa:chicken'],
    ]],
    ['From the wok', 'नूडल्स और राइस', 'half for one, full for two', [
      ['no-v', 'Hakka noodles', 'वेज हक्का नूडल्स', 1, 90, 150, 'nood:veg'], ['no-g', 'Chilli garlic noodles', 'चिली गार्लिक नूडल्स', 1, 100, 160, 'nood:chilli'], ['no-e', 'Egg noodles', 'एग नूडल्स', 0, 100, 160, 'nood:egg'], ['no-c', 'Chicken noodles', 'चिकन नूडल्स', 0, 110, 180, 'nood:chicken'],
      ['ri-v', 'Vegetable fried rice', 'वेज फ्राइड राइस', 1, 90, 150, 'rice:veg'], ['ri-c', 'Chicken fried rice', 'चिकन फ्राइड राइस', 0, 110, 180, 'rice:chicken'], ['ch-v', 'Chow fan, rice and noodles', 'वेज चाऊ फैन', 1, 100, 170, 'chow:veg'], ['ch-c', 'Chicken chow fan', 'चिकन चाऊ फैन', 0, 120, 210, 'chow:chicken'],
    ]],
    ['Tossed in sauce', 'चिली और मंचूरियन', 'half for one, full for two', [
      ['dr-h', 'Honey chilli potato', 'हनी चिली पोटैटो', 1, 110, 180, 'dry:potato'], ['dr-m', 'Vegetable manchurian', 'वेज मंचूरियन', 1, 120, 190, 'dry:manch'], ['dr-p', 'Chilli paneer', 'चिली पनीर', 1, 160, 270, 'dry:paneer'], ['dr-c', 'Chilli chicken', 'चिली चिकन', 0, 170, 280, 'dry:chicken'], ['dr-l', 'Chicken lollipop', 'चिकन लॉलीपॉप', 0, 0, 280, 'dry:lolli'], ['dr-r', 'Salt and pepper prawn', 'सॉल्ट पेपर प्रॉन', 0, 0, 480, 'dry:prawn'],
    ]],
    ['Off the coals', 'तंदूर से', 'eight pieces', [
      ['tk-p', 'Paneer tikka', 'पनीर टिक्का', 1, 0, 280, 'tikka:paneer'], ['tk-c', 'Malai chaap', 'मलाई चाप', 1, 0, 260, 'tikka:chaap'], ['tk-m', 'Tandoori mushroom', 'तंदूरी मशरूम', 1, 0, 240, 'tikka:mush'],
    ]],
    ['Low flame', 'धीमी आँच', 'with rice on the side', [
      ['cu-d', 'Dal makhani', 'दाल मखनी', 1, 140, 220, 'curry:dal'], ['cu-r', 'Rajma', 'राजमा', 1, 0, 190, 'curry:rajma'], ['cu-s', 'Shahi paneer', 'शाही पनीर', 1, 0, 280, 'curry:shahi'], ['cu-p', 'Palak paneer', 'पालक पनीर', 1, 0, 280, 'curry:palak'], ['ri-j', 'Jeera rice', 'जीरा राइस', 1, 0, 130, 'rice:jeera'],
    ]],
  ];
  const D = {}; MENU.forEach(([, , , l]) => l.forEach((d) => { D[d[0]] = { id: d[0], en: d[1], hi: d[2], veg: !!d[3], half: d[4], full: d[5], pic: d[6] }; }));
  const SETS = { me: [1, ['th-v:full', 'ms-v:half']], two: [2, ['ms-c:full', 'no-g:full', 'dr-c:half', 'so-m:full']], veg4: [4, ['mc-p:full', 'dr-h:full', 'ch-v:full', 'cu-d:full', 'ri-j:full', 'tk-c:full']], six: [6, ['ms-v:full', 'mh-c:full', 'dr-l:full', 'dr-p:full', 'no-c:full', 'ri-v:full', 'tk-p:full', 'cu-d:full']] };

  let table = [], people = 2, how = 'here', hindi = false; // table: [{ key, d, size, custom }]
  const tb = $('#tb'), card = $('#card'), list = $('#b-list'), MAXN = 8;
  function drawMenu() {
    const vegOnly = $('#veg-only').checked; card.innerHTML = '';
    MENU.forEach(([en, hi, note, l]) => {
      const rows = l.filter((d) => !vegOnly || d[3]); if (!rows.length) return; const s = document.createElement('div'); s.className = 'group';
      const h = document.createElement('h3'), a = document.createElement('span'), b = document.createElement('small'); a.textContent = hindi ? hi : en; if (hindi) a.lang = 'hi'; b.textContent = note; h.append(a, b); s.append(h);
      rows.forEach(([id]) => { const d = D[id], r = document.createElement('div'); r.className = 'dish'; r.innerHTML = `<i class="mk ${d.veg ? 'veg' : 'non'}" role="img" aria-label="${d.veg ? 'Vegetarian' : 'Not vegetarian'}"></i><p></p><div></div>`; const p = $('p', r); p.textContent = hindi ? d.hi : d.en; if (hindi) p.lang = 'hi';
        [['half', hindi ? 'हाफ़' : 'Half'], ['full', d.half ? (hindi ? 'फ़ुल' : 'Full') : /soup|thukpa|curry/.test(d.pic) ? (hindi ? 'कटोरा' : 'Bowl') : (hindi ? 'प्लेट' : 'Plate')]].forEach(([z, w]) => { if (!d[z]) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.k = id + ':' + z; b.setAttribute('aria-label', `Add ${d.en}, ${d.half ? z : 'plate'}, ${d[z]} rupees`); b.innerHTML = `<small${hindi ? ' lang="hi"' : ''}>${w}</small>${rs(d[z])}`; $('div', r).append(b); }); s.append(r); });
      card.append(s);
    }); mark();
  }
  const count = () => table.reduce((m, x) => { m[x.key] = (m[x.key] || 0) + 1; return m; }, {});
  function mark() { const c = count(); $$('.dish button', card).forEach((b) => { const n = c[b.dataset.k] || 0; b.classList.toggle('on', n > 0); const s = $('small', b); s.dataset.w ??= s.textContent; s.textContent = n > 1 ? s.dataset.w + ' × ' + n : s.dataset.w; }); }
  const priceOf = (x) => x.price ?? D[x.id][x.size];
  const nameOf = (x) => x.name || D[x.id].en;
  const sizeOf = (x) => x.name ? 'full' : D[x.id].half ? x.size : 'plate';
  function refresh() {
    tb.dataset.items = table.slice(0, 12).map((x) => (x.pic || D[x.id].pic) + '@' + x.size).join(','); tb.dataset.n = people;
    const c = count(), seen = new Set(); list.innerHTML = '';
    table.forEach((x) => { if (seen.has(x.key)) return; seen.add(x.key); const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; const z = sizeOf(x); b.textContent = (c[x.key] > 1 ? c[x.key] + ' × ' : '') + nameOf(x) + (z === 'half' ? ' (half)' : ''); b.setAttribute('aria-label', 'Take off one ' + nameOf(x)); b.addEventListener('click', () => { let i = table.length - 1; while (table[i].key !== x.key) i--; table.splice(i, 1); refresh(); }); li.append(b); list.append(li); });
    const sum = table.reduce((a, x) => a + priceOf(x), 0), n = table.length; $('#b-total').textContent = rs(sum); $('#b-each').textContent = n && people > 1 ? rs(Math.ceil(sum / people)) + ' each' : '';
    $('#b-count').textContent = !n ? 'The table is empty.' : n > 12 ? `${n} plates. The last ${n - 12} come when there is room.` : n === 1 ? '1 plate on the table.' : `${n} plates on the table.`;
    $('#n-num').textContent = people === 1 ? '1 person' : people + ' people'; $('#n-less').disabled = people <= 1; $('#n-more').disabled = people >= MAXN; mark(); slip(); changed();
  }
  const put = (id, size) => { if (table.length < 20) table.push({ key: id + ':' + size, id, size }); refresh(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { const [id, z] = b.dataset.k.split(':'); put(id, z); } });
  group($('#sets'), (v) => { const [n, l] = SETS[v]; people = n; table = l.map((k) => { const [id, size] = k.split(':'); return { key: k, id, size }; }); refresh(); });
  $('#n-less').addEventListener('click', () => { people = Math.max(1, people - 1); refresh(); }); $('#n-more').addEventListener('click', () => { people = Math.min(MAXN, people + 1); refresh(); });
  $('#veg-only').addEventListener('change', drawMenu); $('#hindi').addEventListener('change', (e) => { hindi = e.target.checked; drawMenu(); });

  /* ---------- one momo, four fires ---------- */
  const mo = $('#mo'), FL = { veg: 'v', paneer: 'p', chicken: 'c' }, FI = { steam: 's', oil: 'o', coal: 'c', chilli: 'h' };
  const pBtn = $('#pleat'), pText = $('#pleat-text'), pSkip = $('#pleat-skip'); let pl = 18, hold = 0;
  const moPrices = () => { const k = FL[mo.dataset.fill]; for (const f in FI) $('#p-' + f).textContent = rs(D['m' + FI[f] + '-' + k].full); };
  group($('#fill'), (v) => { mo.dataset.fill = v; press($('#fill'), v); moPrices(); changed(); });
  group($('#ways'), (v) => { mo.dataset.fire = v; press($('#ways'), v); if (pl < 18) setPleat(18, true); changed(); });
  function setPleat(n, quiet) {
    pl = Math.min(18, n); mo.dataset.pleat = pl; const open = pl < 18; pSkip.hidden = !open;
    pBtn.textContent = open ? (pl ? 'Fold again' : 'Make a fold') : 'Pleat one yourself';
    pText.textContent = open ? (pl === 0 ? 'Filling in the middle. Now pinch the edge, a little at a time. You can hold the button.' : `${pl} of 18. ${pl < 5 ? 'Small folds.' : pl < 10 ? 'Keep turning it.' : pl < 15 ? 'Do not let the filling touch the edge.' : 'Nearly closed.'}`) : quiet ? 'Eighteen folds close one momo.' : 'Closed. It goes in with the other five.';
    changed();
  }
  const stopHold = () => { clearInterval(hold); hold = 0; };
  const fold = () => { if (pl >= 18) { stopHold(); return; } setPleat(pl + 1); if (pl >= 18) { stopHold(); fresh = true; } };
  let fresh = false; // the press that finishes the momo should not open a new one
  pBtn.addEventListener('pointerdown', (e) => { if (e.button) return; if (pl < 18) { fresh = false; stopHold(); hold = setInterval(fold, 240); } });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((t) => pBtn.addEventListener(t, stopHold));
  pBtn.addEventListener('click', () => { if (fresh) { fresh = false; return; } if (pl >= 18) setPleat(0); else { fold(); fresh = false; } });
  pBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  pSkip.addEventListener('click', () => setPleat(18, true));
  $('#mo-add').addEventListener('click', () => { if (pl < 18) setPleat(18, true); const id = 'm' + FI[mo.dataset.fire] + '-' + FL[mo.dataset.fill]; put(id, 'full'); $('#mo-said').textContent = `${D[id].en}: on the table.`; });

  /* ---------- rice or noodles ---------- */
  const mx = $('#mx'), mixIn = $('#mix'), ADD = { none: 0, paneer: 40, egg: 20, chicken: 40, prawn: 90 }, HOT = ['no chilli', 'some chilli', 'more chilli', 'too much chilli'], AN = { none: 'vegetables', paneer: 'paneer', egg: 'egg', chicken: 'chicken', prawn: 'prawn' };
  const mixKind = (m) => m < 8 ? ['Fried rice', 'rice'] : m > 92 ? ['Hakka noodles', 'nood'] : ['Chow fan', 'chow'];
  const mixNow = () => { const m = +mixIn.value, [n, k] = mixKind(m), a = mx.dataset.add, h = +mx.dataset.hot; return { m, k, name: `${n} with ${AN[a]}, ${HOT[h]}`, price: (k === 'chow' ? 170 : 150) + ADD[a], pic: k + ':' + (a === 'chicken' || a === 'prawn' ? 'chicken' : h > 1 ? (k === 'nood' ? 'chilli' : 'hot') : a === 'egg' ? 'egg' : 'veg') }; };
  function mixed() {
    const o = mixNow(), m = o.m; mx.dataset.mix = m; $('#mx-name').textContent = o.name; $('#mx-price').textContent = rs(o.price) + ' full plate';
    const r = $('#w-rice').style, n = $('#w-nood').style; r.setProperty('--k', (1.12 - m * 0.0072).toFixed(3)); n.setProperty('--k', (0.4 + m * 0.0072).toFixed(3));
    mixIn.setAttribute('aria-valuetext', m < 8 ? 'All rice' : m > 92 ? 'All noodles' : `${100 - m}% rice, ${m}% noodles`); changed();
  }
  mixIn.addEventListener('input', mixed);
  group($('#hot'), (v) => { mx.dataset.hot = v; press($('#hot'), v); mixed(); }); group($('#add'), (v) => { mx.dataset.add = v; press($('#add'), v); mixed(); });
  $('#mx-add').addEventListener('click', () => { const o = mixNow(); if (table.length < 20) table.push({ key: 'x:' + o.name, name: o.name, price: o.price, pic: o.pic, size: 'full' }); refresh(); $('#mx-said').textContent = `${o.name}: on the table.`; });

  /* ---------- the order slip ---------- */
  const t12 = (v) => { if (!v) return ''; let [h, m] = v.split(':').map(Number); const p = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${p}`; };
  function slip() {
    const c = count(), seen = new Set(), l = []; table.forEach((x) => { if (seen.has(x.key)) return; seen.add(x.key); l.push(`${c[x.key]} × ${nameOf(x)}${sizeOf(x) === 'half' ? ' (half)' : ''}`); });
    const sum = table.reduce((a, x) => a + priceOf(x), 0), nm = $('#o-name').value.trim(), at = t12($('#o-time').value), note = $('#o-note').value.trim(), wh = $('#o-where').value.trim();
    const first = how === 'here' ? `Table for ${people}${at ? ' at ' + at : ''}` : how === 'take' ? `To take away${at ? ', ready at ' + at : ''}` : `To deliver${at ? ' by ' + at : ''}${wh ? '\n' + wh : ''}`;
    $('#o-msg').textContent = `Namaste Lapat${nm ? ', this is ' + nm : ''}.\n${first}.\n\n${l.length ? l.join('\n') : 'We will choose when we get there.'}${note ? '\n\nFor the cook: ' + note : ''}${sum ? '\n\nTotal ' + rs(sum) : ''}`;
  }
  group($('#how'), (v) => { how = v; press($('#how'), v); $('#o-where-f').hidden = v !== 'home'; $('#o-when-l').textContent = { here: 'Table for what time', take: 'Ready at what time', home: 'By what time' }[v]; slip(); });
  ['o-name', 'o-time', 'o-note', 'o-where'].forEach((i) => $('#' + i).addEventListener('input', slip));
  $('#o-send').addEventListener('click', () => { $('#o-said').textContent = 'On a real site this opens WhatsApp with the message ready. Here, nothing is sent.'; });
  $('#o-copy').addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText($('#o-msg').textContent); ok = true; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#o-msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } $('#o-said').textContent = ok ? 'Copied.' : 'The message is selected. Copy it from here.'; });

  /* ---------- the walk ---------- */
  const STOPS = [[0, 'Metro, gate 2', 'Petrol, and somebody’s perfume.'], [0.13, 'The market arch', 'Marigolds, wet newspaper, hot tea.'], [0.34, 'The tailors', 'Steam irons. And something frying, far off.'], [0.52, 'The peepal tree', 'Garlic. It just hit a very hot pan.'], [0.72, 'The last bend', 'Garlic, soy sauce, charcoal. You are walking faster.'], [0.93, 'Lapat', 'Everything. Sit anywhere.']];
  const ln = $('#ln'), walk = $('#walk'), wBtn = $('#walk-go'); let raf = 0, at = -1;
  function setWalk(u) { walk.value = Math.round(u * 1000); ln.dataset.t = u.toFixed(4); let i = STOPS.length - 1; while (i && u < STOPS[i][0] - 0.02) i--; const left = Math.round((1 - u) * 24) * 10; $('#walk-at').innerHTML = `<b>${STOPS[i][1]}</b> ${left > 0 ? left + ' metres to go.' : 'You are here.'}`; if (i !== at) { at = i; $('#walk-nose b').textContent = STOPS[i][2]; } walk.setAttribute('aria-valuetext', `${STOPS[i][1]}, ${left} metres to go`); changed(); }
  const stopWalk = () => { cancelAnimationFrame(raf); raf = 0; wBtn.textContent = rmq.matches ? 'Next stop' : +walk.value >= 995 ? 'Walk again' : 'Walk'; };
  wBtn.addEventListener('click', () => {
    if (rmq.matches) { const n = (at + 1) % STOPS.length; setWalk(n === STOPS.length - 1 ? 1 : STOPS[n][0]); return; } if (raf) return stopWalk();
    let u = +walk.value / 1000, last = 0; if (u > 0.99) u = 0; wBtn.textContent = 'Stop'; const step = (now) => { const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; u = Math.min(1, u + dt / 15); setWalk(u); if (u >= 1) return stopWalk(); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
  });
  walk.addEventListener('input', () => { if (raf) stopWalk(); setWalk(+walk.value / 1000); stopWalk(); });

  drawMenu(); moPrices(); mixed(); setWalk(0); stopWalk();
  const [n0, l0] = SETS.two; people = n0; table = l0.map((k) => { const [id, size] = k.split(':'); return { key: k, id, size }; }); refresh();
})();
