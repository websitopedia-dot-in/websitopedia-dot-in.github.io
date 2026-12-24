/* Nijama (sample): the wish on the big screen, the evening, excuses, the film,
   places and the booking message. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inView = (el, f) => { if (!('IntersectionObserver' in window)) return; const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); f(); } }, { threshold: 0.55 }); io.observe(el); };

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn.addEventListener('click', () => { const o = menu.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', menu).forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  /* ---------- the wish ---------- */
  const WORDS = {
    bday: { en: 'Happy Birthday', te: 'పుట్టినరోజు శుభాకాంక్షలు', hi: 'जन्मदिन मुबारक', ur: 'سالگرہ مبارک' },
    anni: { en: 'Happy Anniversary', te: 'పెళ్లిరోజు శుభాకాంక్షలు', hi: 'शादी की सालगिरह मुबारक', ur: 'شادی کی سالگرہ مبارک' },
    prop: { en: 'Will you marry me,', te: 'నన్ను పెళ్లి చేసుకుంటావా?', hi: 'मुझसे शादी करोगे?', ur: 'مجھ سے شادی کرو گے؟' },
    thank: { en: 'Thank you', te: 'ధన్యవాదాలు', hi: 'शुक्रिया', ur: 'شکریہ' },
  };
  const OCC = { bday: 'Birthday', anni: 'Anniversary', prop: 'Proposal', thank: 'Thank you' };
  const mall = $('[data-view="mall"]'), W = { on: 1, occ: 'bday', lang: 'en', name: 'Amma', n: 1, f: 0 };
  const go = $('#w-go'), nameIn = $('#w-name'), bName = $('#b-name'), bOcc = $('#b-occ');
  let touched = false, timer = 0;
  function wish() {
    const nm = W.name.trim(), en = W.occ === 'prop' && W.lang === 'en';
    mall.dataset.wish = JSON.stringify({ on: W.on, occ: W.occ, lang: W.lang, f: W.f, top: en && !nm ? 'Will you marry me?' : WORDS[W.occ][W.lang], name: en && nm ? nm + '?' : nm, n: W.n });
    go.textContent = W.on ? 'Watch it again' : 'Light it up';
    $('#fb1').textContent = WORDS[W.occ][W.lang]; $('#fb2').textContent = nm; const l = nm.length; $('#fb2').setAttribute('font-size', l > 14 ? 42 : l > 8 ? 60 : 84);
    changed();
  }
  const loadFonts = () => { // the screen's letters: fetch each script only when it is chosen
    const F = { te: '700 60px "Baloo Tammudu 2"', hi: '700 60px "Baloo 2"', ur: '700 60px "Noto Nastaliq Urdu"' }, n = W.name, need = [];
    if (F[W.lang]) need.push([F[W.lang], WORDS[W.occ][W.lang]]);
    if (/[\u0C00-\u0C7F]/.test(n)) need.push([F.te, n]); if (/[\u0900-\u097F]/.test(n)) need.push([F.hi, n]); if (/[\u0600-\u06FF]/.test(n)) need.push([F.ur, n]);
    const script = document.fonts ? Promise.all(need.map(([f, x]) => document.fonts.load(f, x))) : Promise.resolve();
    let late = false; script.then(() => { if (late) { W.f += 1; wish(); } }).catch(() => {}); // letters that arrive late are painted again
    return Promise.race([script, new Promise((r) => setTimeout(() => { late = true; r(); }, 1200))]).catch(() => {});
  };
  const light = () => { clearTimeout(timer); loadFonts().then(() => { W.on = 1; W.n += 1; wish(); }); };
  nameIn.addEventListener('input', () => { touched = true; W.name = nameIn.value; bName.value = nameIn.value; clearTimeout(timer); timer = setTimeout(light, 420); quote(); });
  $('#w-occ').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; touched = true; W.occ = b.dataset.v; press($('#w-occ'), W.occ); bOcc.value = W.occ; light(); quote(); });
  $('#w-lang').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; touched = true; W.lang = b.dataset.v; press($('#w-lang'), W.lang); light(); quote(); });
  $('#wish').addEventListener('submit', (e) => {
    e.preventDefault(); touched = true; nameIn.blur();
    if (W.on && !reduce) { W.on = 0; wish(); clearTimeout(timer); timer = setTimeout(light, 1700); } else light();
    if (mall.getBoundingClientRect().top < 40) mall.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  });
  // first visit: an ordinary shoe advert, then the wish
  if (!reduce) { W.on = 0; wish(); timer = setTimeout(() => { if (!touched) light(); }, 2600); } else wish();

  /* ---------- the evening ---------- */
  const TRIP = [
    [0, '5:10', 'Home', '“This shirt does not fit. Come with me, ten minutes.”', 'The wish has already been tested on the big screen, before the crowd came in.'],
    [0.2, '5:32', 'Charminar', '“We are passing anyway. Let me just look at bangles.”', 'You share your live location. We can see the delay, so the screen slot moves with you.'],
    [0.45, '6:04', 'Irani chai', '“Chai first. Nobody changes a shirt on an empty stomach.”', 'The cake goes up in the service lift. The flowers wait with the pearl shop on level 2.'],
    [0.69, '6:31', 'Cable bridge', '“Why do you keep checking your phone?”', 'Two cameras take their places: one at the rail, one who looks like a tourist.'],
    [0.86, '6:48', 'Parking', '“Which floor is the shirt shop?”', 'Stand near the pillar with the green sticker. The screen operator is on the line with us.'],
    [1, '6:55', 'Level 2', '“Nijama?”', 'Your wish stays up for 60 seconds. Both cameras are rolling.'],
  ];
  const city = $('[data-view="city"]'), range = $('#trip-t'), stops = $('#stops'), play = $('#trip-play');
  let raf = 0, at = -1;
  TRIP.forEach(([t, clock, place], i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--x', t * 100 + '%'); b.innerHTML = `<b>${clock}</b>${place}`; b.setAttribute('aria-label', `${clock} PM, ${place}`); b.addEventListener('click', () => { stop(); setTrip(TRIP[i][0]); }); stops.append(b); });
  function setTrip(t) {
    range.value = Math.round(t * 1000); city.dataset.t = t.toFixed(4); let i = 0; while (i < TRIP.length - 1 && t >= TRIP[i + 1][0] - 0.035) i++;
    if (i !== at) { at = i; $$('button', stops).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $('#t-they').textContent = TRIP[i][3]; $('#t-us').textContent = TRIP[i][4]; range.setAttribute('aria-valuetext', `${TRIP[i][1]} PM, ${TRIP[i][2]}`); }
    changed();
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = 'Play the evening'; };
  const run = () => {
    if (raf) return stop(); let t = +range.value / 1000; if (t > 0.985) t = 0; let last = 0; play.textContent = 'Pause'; setTrip(t);
    const step = (now) => { const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; t += dt / 24; if (t >= 1) { setTrip(1); return stop(); } setTrip(t); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
  };
  range.addEventListener('input', () => { stop(); setTrip(+range.value / 1000); });
  play.addEventListener('click', () => { if (reduce) { const n = (at + 1) % TRIP.length; setTrip(TRIP[n][0]); } else run(); });
  if (reduce) play.textContent = 'Next stop'; setTrip(0); if (!reduce) inView(city, () => { if (!raf && +range.value === 0) run(); });

  /* ---------- excuses ---------- */
  const EXC = {
    amma: [
      ['“Amma, this shirt is the wrong size. Come with me, ten minutes.”', '“అమ్మా, ఈ షర్ట్ సైజు సరిపోలేదు. నాతో రా, పది నిమిషాలే.”', 'We give you a shirt in a shop bag, with a bill.'],
      ['“Amma, help me choose a saree for my boss’s wife.”', '“అమ్మా, మా బాస్ వాళ్ల ఆవిడకి చీర సెలెక్ట్ చేయాలి. నువ్వే చూడు.”', 'The saree shop facing the screen will be expecting you.'],
      ['“Amma, the doctor said to walk 20 minutes. Let us do it in AC.”', '“అమ్మా, డాక్టర్ ఇరవై నిమిషాలు నడవమన్నారు. ఏసీలో నడుద్దాం.”', 'One full round of level 2 ends exactly at the railing.'],
    ],
    nanna: [
      ['“Nanna, parking is free until seven today.”', '“నాన్నా, ఈరోజు ఏడు వరకు పార్కింగ్ ఫ్రీ అంట.”', 'We pay for the parking.'],
      ['“Nanna, only you can check this mixer’s warranty.”', '“నాన్నా, ఈ మిక్సీ వారంటీ సరిగ్గా ఉందో లేదో నువ్వే చూడాలి.”', 'The demo counter has the best view of the screen.'],
      ['“Nanna, the phone shop wants the owner to come.”', '“నాన్నా, ఫోన్ షాప్ వాళ్లు ఓనర్ రావాలంటున్నారు.”', 'Our person at the desk will write down his number and look serious.'],
    ],
    wife: [
      ['“My cousin is in town. We say hello and leave.”', '“మా కజిన్ వచ్చాడు. హలో చెప్పి వచ్చేద్దాం.”', 'We send a cousin. He is very convincing.'],
      ['“Wear something nice. There is an office family photo.”', '“కొంచెం మంచి డ్రెస్ వేసుకో. ఆఫీస్ ఫ్యామిలీ ఫోటో ఉంది.”', 'It also explains the photographer.'],
      ['“I left my charger at the food court.”', '“ఫుడ్ కోర్ట్‌లో నా ఛార్జర్ మర్చిపోయా.”', 'There will be a charger at the counter with your name on it.'],
    ],
    husband: [
      ['“There is a match on the big screen.”', '“బిగ్ స్క్రీన్ మీద మ్యాచ్ ఉంది.”', 'There is, until 6:54.'],
      ['“I need someone to carry the bags.”', '“బ్యాగులు మోయడానికి ఒకరు కావాలి.”', 'We give you three empty bags to begin with.'],
      ['“The car is making that sound again. Check the boot.”', '“కారు మళ్లీ ఆ సౌండ్ చేస్తోంది. డిక్కీ చూడు.”', 'Best with the car boot surprise. He opens it himself.'],
    ],
    friend: [
      ['“I have a date. Come, but stand far away.”', '“నాకు డేట్ ఉంది. రా, కానీ దూరంగా నిలబడు.”', 'Far away is the pillar with the green sticker.'],
      ['“They are giving free biryani on level 4.”', '“లెవెల్ 4లో ఫ్రీ బిర్యానీ ఇస్తున్నారు.”', 'We arrange the biryani too. A lie should not leave anyone hungry.'],
      ['“Help me return a gift. Do not ask whose.”', '“ఒక గిఫ్ట్ రిటర్న్ చేయాలి. ఎవరిదో అడగకు.”', 'We wrap one for you to carry.'],
    ],
  };
  let who = 'amma', xi = 0;
  const excuse = () => { const x = EXC[who][xi]; $('#x-en').textContent = x[0]; $('#x-te').textContent = x[1]; $('#x-do').textContent = x[2]; };
  $('#x-who').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; who = b.dataset.v; xi = 0; press($('#x-who'), who); excuse(); });
  $('#x-next').addEventListener('click', () => { xi = (xi + 1) % 3; excuse(); }); excuse();

  /* ---------- the film ---------- */
  const CAP = [
    [-3, 'An advert for office shoes', 'She wonders who buys shoes at 6:54 in the evening.'],
    [-1.6, 'You are smiling too much', 'This is where people nearly spoil it. Look at your phone.'],
    [-0.2, 'Her own name', 'It takes a second to read, because nobody expects it.'],
    [0.8, '“Nijama?”', 'Telugu for “Really?”. It is the first thing we hear, so we took it as our name.'],
    [2, 'Both hands go up', 'Strangers on the other side have started clapping.'],
    [3.4, 'She finds you', 'She wants to know who else knew. Everyone knew.'],
    [5, 'The laugh', 'This is the part the family will play again and again.'],
    [7.1, 'And then, thank you', 'Give her a minute. The cake can wait in the lift.'],
  ];
  const face = $('[data-view="face"]'), fs = $('#f-s'), fp = $('#f-play'), finder = $('#finder'); let fraf = 0, ci = -1;
  function setFilm(s) {
    fs.value = Math.round(s * 10); face.dataset.s = s.toFixed(2); finder.classList.toggle('lit', s >= -0.2); const a = Math.max(0, s + 3); $('#f-time').textContent = `00:${String(Math.floor(a)).padStart(2, '0')}`;
    let i = 0; while (i < CAP.length - 1 && s >= CAP[i + 1][0]) i++; if (i !== ci) { ci = i; $('#f-h').textContent = CAP[i][1]; $('#f-p').textContent = CAP[i][2]; } fs.setAttribute('aria-valuetext', `${s.toFixed(1)} seconds, ${CAP[i][1]}`); changed();
  }
  const fstop = () => { cancelAnimationFrame(fraf); fraf = 0; fp.textContent = 'Play'; };
  const frun = () => { if (fraf) return fstop(); let s = +fs.value / 10; if (s > 7.8) s = -3; let last = 0; fp.textContent = 'Pause'; const step = (now) => { const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; s += dt * 0.62; if (s >= 8) { setFilm(8); return fstop(); } setFilm(s); fraf = requestAnimationFrame(step); }; fraf = requestAnimationFrame(step); };
  fs.addEventListener('input', () => { fstop(); setFilm(+fs.value / 10); });
  fp.addEventListener('click', () => { if (reduce) { const n = (ci + 1) % CAP.length; setFilm(n === 0 ? -3 : n === 7 ? 8 : CAP[n][0] + 0.4); } else frun(); });
  if (reduce) fp.textContent = 'Next';
  $('#f-cam').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press($('#f-cam'), b.dataset.v); face.dataset.cam = b.dataset.v; changed(); });
  setFilm(-3); if (!reduce) inView(finder, () => { if (!fraf && +fs.value === -30) frun(); });

  /* ---------- places ---------- */
  const PLACE = {
    theatre: ['The trailer is made of your photos. Then the lights come up, and the row behind is full of family.', 'Two and a half hours, for 2 to 8 people. Book 2 days ahead.'],
    home: ['You give us a key, or a kind neighbour. We set up while they are out, and leave the kitchen as we found it.', 'Set up in 90 minutes. Book a day ahead.'],
    roof: ['Flowers, candles, letters, a table for two, and a photographer behind the water tank.', 'Two hours from sunset. Book 7 days ahead.'],
    boot: ['Balloons, a cake and a banner in your own car, done while they finish their chai.', 'Set up in 20 minutes, anywhere safe to park. Book a day ahead.'],
  };
  const box = $('[data-view="box"]'); let kind = 'theatre';
  const place = () => { box.dataset.kind = kind; press($('#p-kind'), kind); $('#p-text').textContent = PLACE[kind][0]; $('#p-when').textContent = PLACE[kind][1]; changed(); };
  $('#p-kind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.v; place(); }); place();
  $('#p-pick').addEventListener('click', () => { $(`input[name="where"][value="${kind}"]`).checked = true; quote(); });

  /* ---------- booking ---------- */
  const WHERE = [['screen', 'Mall big screen', 6500, 5, 'the big screen'], ['theatre', 'Private theatre', 4500, 2, 'a private theatre'], ['home', 'At home', 5500, 1, 'a surprise at home'], ['roof', 'Rooftop for two', 14000, 7, 'a rooftop'], ['boot', 'Car boot', 3500, 1, 'the car boot']];
  const EXTRA = [['cake', 'Cake, 1 kg, eggless', 900], ['roses', 'Two dozen roses', 1200], ['singer', 'Singer with a guitar, 20 min', 3500], ['reel', 'Reel the same night', 1000], ['cam', 'Second camera', 1500]];
  $('#b-where').innerHTML = WHERE.map(([k, n, p], i) => `<label class="opt"><input type="radio" name="where" value="${k}"${i ? '' : ' checked'}><span>${n}</span><b>${rs(p)}</b></label>`).join('');
  $('#b-extra').innerHTML = EXTRA.map(([k, n, p]) => `<label class="opt"><input type="checkbox" name="extra" value="${k}"${k === 'cake' ? ' checked' : ''}><span>${n}</span><b>${rs(p)}</b></label>`).join('');
  const form = $('#form'), date = $('#b-date'), note = $('#b-note'), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = new Date(); today.setHours(0, 0, 0, 0); const plus = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
  date.min = iso(today); date.value = iso(plus(9));
  const nice = (d) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  function quote() {
    if (!form.where) return;
    const w = WHERE.find((x) => x[0] === form.where.value), ex = EXTRA.filter((x) => $(`input[value="${x[0]}"]`, form).checked), sum = w[2] + ex.reduce((a, x) => a + x[2], 0);
    $('#b-total').textContent = rs(sum);
    const [y, m, d] = (date.value || '').split('-').map(Number), dt = y ? new Date(y, m - 1, d) : null, left = dt ? Math.round((dt - today) / 864e5) : null, v = $('#b-verdict'), need = `${w[3]} day${w[3] > 1 ? 's' : ''}`;
    const ok = left !== null && left >= w[3]; v.classList.toggle('late', !ok); const cap = w[4][0].toUpperCase() + w[4].slice(1);
    v.textContent = left === null ? 'Pick a date and we will tell you if there is time.' : left < 0 ? 'That day has gone. We are good, but not that good.' : ok ? `${left === 1 ? 'Tomorrow is' : `${left} days is`} enough. ${cap} needs ${need}.` : `Tight. ${cap} needs ${need}. ${w[3] > 2 ? 'A theatre, home or the car boot can be faster.' : 'Message us and we will try.'}`;
    const nm = bName.value.trim() || 'someone special', you = $('#b-you').value.trim(), line = w[0] === 'screen' ? `\nOn the screen: ${WORDS[W.occ][W.lang].replace(/,$/, '')}${W.occ === 'prop' && W.lang === 'en' ? `, ${nm}?` : ` ${nm}`}` : '';
    $('#b-msg').textContent = `Hi Nijama, this is ${you || '(your name)'}. I want to surprise ${nm}.\n\nFor: ${OCC[bOcc.value]}\nWhere: ${w[1]}\nWhen: ${dt ? nice(dt) : 'not sure yet'}${line}${ex.length ? `\nAdd: ${ex.map((x) => x[1].split(',')[0].toLowerCase()).join(', ')}` : ''}\n\nCalls: ${((c) => c[0].toLowerCase() + c.slice(1))($('#b-call').value)}. I have saved you as “${$('#b-as').value}”.`;
  }
  form.addEventListener('input', (e) => { if (e.target === bName) { W.name = nameIn.value = bName.value; touched = true; W.on = 1; W.n += 1; wish(); } if (e.target === bOcc) { W.occ = bOcc.value; press($('#w-occ'), W.occ); touched = true; light(); } e.target.classList.remove('bad'); quote(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const y = $('#b-you'), t = $('#b-tel'), bad = [[y, y.value.trim().length < 2, 'Please add your name.'], [t, t.value.replace(/\D/g, '').length < 10, 'Please add a 10-digit WhatsApp number.']].filter((x) => x[1]);
    [y, t].forEach((i) => i.classList.toggle('bad', bad.some((b) => b[0] === i))); note.classList.toggle('err', !!bad.length);
    if (bad.length) { note.textContent = bad[0][2]; bad[0][0].focus(); return; }
    note.textContent = 'This is a demo, so nothing was sent. On a real site, WhatsApp opens now with this message ready.';
  });
  quote();
})();
