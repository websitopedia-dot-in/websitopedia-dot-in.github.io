/* Arogika Multispeciality Clinic: page helpers that work with or without 3D. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var send = function (name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); };
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* Menu */
  var nav = document.getElementById('nav');
  var btn = nav.querySelector('.menu-btn');
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  $$('#menu a').forEach(function (a) {
    a.addEventListener('click', function () { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); });
  });
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 10); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Visit steps. Moves on by itself until someone picks one. */
  var STEPS = [
    '<b>Book online or by phone.</b> Pick a department, a doctor and a time that suits you. We send your token number by SMS.',
    '<b>Check in at the front desk.</b> Show your token, and we pull up your file. Your turn shows on the screen in the waiting area.',
    '<b>See your doctor.</b> A calm consultation room, with time to explain and ask questions.',
    '<b>Get tests done here.</b> Blood tests, X-ray and ECG in the same building. Reports come to your phone.',
    '<b>Collect your medicines.</b> The pharmacy packs your prescription with clear labels on how to take each one.'
  ];
  var heroView = $('[data-view="hero"]'), stepBtns = $$('.steps button'), stepText = $('#step-text');
  function setStep(s) {
    heroView.dataset.step = s;
    stepBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.step === String(s))); });
    stepText.innerHTML = STEPS[s];
    send('stepchange', s);
  }
  var auto = !reduce, autoT = 0;
  stepBtns.forEach(function (b) {
    b.addEventListener('click', function () { auto = false; clearInterval(autoT); setStep(Number(b.dataset.step)); });
  });
  if (auto) {
    var heroOn = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; }).observe($('.hero'));
    autoT = setInterval(function () {
      if (!auto || !heroOn || document.hidden) return;
      setStep((Number(heroView.dataset.step) + 1) % 5);
    }, 5200);
  }

  /* Departments. letter = token series. days: 0 Sun .. 6 Sat, with session times. */
  var M10 = ['10:00', '13:00'], M11 = ['11:00', '14:00'], E5 = ['17:00', '20:00'], E6 = ['18:00', '21:00'];
  var SPECS = {
    cardio: { name: 'Cardiology', kicker: 'Heart care', letter: 'C', text: 'Check-ups and care for the heart and blood pressure, with ECG and echo tests in the same building.', helps: ['Chest discomfort', 'High blood pressure', 'Breathlessness on walking', 'Heart check-ups'], doc: 'Cardiologist, Mon to Sat', sess: { 1: [M10], 2: [M10], 3: [M10], 4: [M10], 5: [M10], 6: [M10] } },
    paeds: { name: 'Paediatrics', kicker: 'Children', letter: 'P', text: 'Care for babies, children and teenagers, from fevers and coughs to growth checks and vaccines.', helps: ['Fever and cold', 'Vaccinations', 'Growth and nutrition', 'Newborn care'], doc: 'Paediatrician, every day', sess: { 0: [M10], 1: [M10], 2: [M10], 3: [M10], 4: [M10], 5: [M10], 6: [M10] } },
    ent: { name: 'ENT', kicker: 'Ear, nose and throat', letter: 'E', text: 'Diagnosis and treatment for ear, nose, throat and sinus problems, including hearing checks.', helps: ['Ear pain and wax', 'Sinus and allergies', 'Sore throat and tonsils', 'Hearing tests'], doc: 'ENT surgeon, Mon, Wed, Fri', sess: { 1: [E5], 3: [E5], 5: [E5] } },
    derma: { name: 'Dermatology', kicker: 'Skin, hair and nails', letter: 'D', text: 'Care for skin, hair and nail problems, with advice you can follow at home.', helps: ['Acne and pigmentation', 'Rashes and allergies', 'Hair fall', 'Nail infections'], doc: 'Dermatologist, Tue, Thu, Sat', sess: { 2: [E5], 4: [E5], 6: [E5] } },
    ortho: { name: 'Orthopaedics', kicker: 'Bones and joints', letter: 'O', text: 'Treatment for bone, joint and muscle problems, from sports injuries to knee and back pain.', helps: ['Knee and back pain', 'Fractures and sprains', 'Sports injuries', 'Arthritis'], doc: 'Orthopaedic surgeon, Mon to Sat', sess: { 1: [E6], 2: [E6], 3: [E6], 4: [E6], 5: [E6], 6: [E6] } },
    gyn: { name: 'Gynaecology & obstetrics', kicker: "Women's health", letter: 'G', text: "Care through every stage of a woman's life, including pregnancy check-ups and scans.", helps: ['Pregnancy care', 'Period problems', 'PCOS', 'Routine check-ups'], doc: 'Gynaecologist, Mon to Sat', sess: { 1: [M11], 2: [M11], 3: [M11], 4: [M11], 5: [M11], 6: [M11] } },
    family: { name: 'Family medicine & diabetes', kicker: 'Everyday health', letter: 'F', text: 'Your first stop for everyday illness, long-term conditions like diabetes and thyroid, and yearly check-ups.', helps: ['Fever and infections', 'Diabetes and thyroid', 'Blood pressure follow-up', 'Health check-ups'], doc: 'Family physician, every day', sess: { 0: [['09:00', '13:00']], 1: [['09:00', '13:00'], E5], 2: [['09:00', '13:00'], E5], 3: [['09:00', '13:00'], E5], 4: [['09:00', '13:00'], E5], 5: [['09:00', '13:00'], E5], 6: [['09:00', '13:00'], E5] } },
    surgery: { name: 'General surgery', kicker: 'Surgery', letter: 'S', text: 'Consultations for conditions that may need a procedure, with day-care surgery at a partner hospital.', helps: ['Hernia', 'Gallstones', 'Piles and fissures', 'Lumps and cysts'], doc: 'General surgeon, Tue, Thu, Sat', sess: { 2: [['11:00', '13:00']], 4: [['11:00', '13:00']], 6: [['11:00', '13:00']] } },
    lab: { name: 'Laboratory', kicker: 'Tests and check-ups', letter: 'L', text: 'Blood, urine and other tests with quick reports, plus home sample collection.', helps: ['Blood tests', 'Health check-up packages', 'Home sample collection', 'Reports on WhatsApp'], doc: 'Lab team, every day from 7 AM', sess: { 0: [['07:00', '11:00']], 1: [['07:00', '11:00']], 2: [['07:00', '11:00']], 3: [['07:00', '11:00']], 4: [['07:00', '11:00']], 5: [['07:00', '11:00']], 6: [['07:00', '11:00']] } },
    psych: { name: 'Psychiatry', kicker: 'Mind and wellbeing', letter: 'M', text: 'Private, unhurried conversations for stress, sleep, mood and other mental health concerns.', helps: ['Stress and anxiety', 'Sleep problems', 'Low mood', 'Counselling'], doc: 'Visiting psychiatrist, Sat', sess: { 6: [['15:00', '18:00']] } },
    physio: { name: 'Physiotherapy', kicker: 'Movement and recovery', letter: 'R', text: 'Guided exercises and therapy to recover from injury or surgery and to ease pain.', helps: ['Back and neck pain', 'After surgery', 'Sports recovery', 'Posture care'], doc: 'Physiotherapists, Mon to Sat', sess: { 1: [['08:00', '12:00'], E5], 2: [['08:00', '12:00'], E5], 3: [['08:00', '12:00'], E5], 4: [['08:00', '12:00'], E5], 5: [['08:00', '12:00'], E5], 6: [['08:00', '12:00']] } }
  };
  var specView = $('[data-view="spec"]'), chips = $$('.chips button');
  function showSpec(k) {
    var s = SPECS[k];
    specView.dataset.spec = k;
    chips.forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.spec === k)); });
    $('#s-kicker').textContent = s.kicker; $('#s-name').textContent = s.name; $('#s-text').textContent = s.text;
    $('#s-helps').innerHTML = s.helps.map(function (h) { return '<li>' + h + '</li>'; }).join('');
    $('#s-doc').textContent = s.doc;
    var sb = $('#s-book'); sb.dataset.pick = k; sb.textContent = 'Book in ' + s.name;
    send('specchange', k);
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { showSpec(b.dataset.spec); }); });

  /* Booking form */
  var form = $('#form'), dept = $('#f-dept'), date = $('#f-date'), slotsEl = $('#slots'), msg = $('#form-msg'), docLine = $('#f-doc');
  Object.keys(SPECS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = SPECS[k].name; dept.appendChild(o); });
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var max = new Date(today); max.setDate(max.getDate() + 30);
  date.min = iso(today); date.max = iso(max);
  var picked = '';
  function hm(t) { var p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function label(m) { var h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? 'PM' : 'AM'; var hh = h % 12 || 12; return hh + ':' + pad(mi) + ' ' + ap; }
  function seed(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function nextOpen(k) {
    var d = new Date(today);
    for (var i = 0; i < 14; i++) { if (SPECS[k].sess[d.getDay()]) return d; d.setDate(d.getDate() + 1); }
    return today;
  }
  function parseDate(v) { var p = v.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
  function renderSlots() {
    var k = dept.value, s = SPECS[k];
    docLine.textContent = s.doc;
    slotsEl.innerHTML = ''; picked = '';
    if (!date.value) { slotsEl.innerHTML = '<p class="none">Pick a date to see the times.</p>'; return; }
    var d = parseDate(date.value), sess = s.sess[d.getDay()];
    if (!sess) { slotsEl.innerHTML = '<p class="none">No ' + s.name + ' sessions on this day. Try ' + iso(nextOpen(k)).split('-').reverse().join('-') + '.</p>'; return; }
    var r = seed(k + date.value), now = new Date(), isToday = iso(d) === iso(today);
    sess.forEach(function (ss) {
      var a = hm(ss[0]), b = hm(ss[1]);
      var h = document.createElement('p'); h.className = 'slot-h'; h.textContent = a < 720 ? 'Morning' : (a < 960 ? 'Afternoon' : 'Evening'); slotsEl.appendChild(h);
      for (var m = a; m < b; m += 20) {
        r = (Math.imul(r, 1103515245) + 12345) >>> 0;
        var taken = (r % 100) < 30 || (isToday && m <= now.getHours() * 60 + now.getMinutes() + 30);
        var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = label(m); bt.dataset.m = m;
        bt.setAttribute('role', 'radio'); bt.setAttribute('aria-checked', 'false');
        if (taken) { bt.disabled = true; bt.setAttribute('aria-label', label(m) + ', booked'); }
        slotsEl.appendChild(bt);
      }
    });
    if (!slotsEl.querySelector('button:not(:disabled)')) slotsEl.insertAdjacentHTML('beforeend', '<p class="none">All times are booked on this day. Please pick another date.</p>');
  }
  slotsEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    $$('#slots button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
    picked = b.dataset.m;
  });
  function pick(k, pack) {
    if (SPECS[k]) {
      dept.value = k;
      date.value = iso(nextOpen(k));
      renderSlots();
    }
    if (pack) $('#f-msg').value = 'Health check-up: ' + pack;
  }
  dept.addEventListener('change', function () { if (!date.value || !SPECS[dept.value].sess[parseDate(date.value).getDay()]) date.value = iso(nextOpen(dept.value)); renderSlots(); });
  date.addEventListener('change', renderSlots);
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-pick]'); if (a) pick(a.dataset.pick, a.dataset.pack);
  });
  pick('cardio');

  var tokenView = $('[data-view="token"]');
  var phoneOk = function (v) { return /^[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '').replace(/^(\+?91)/, '')); };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#f-name'), phone = $('#f-phone');
    [name, phone].forEach(function (x) { x.removeAttribute('aria-invalid'); });
    var err = '';
    if (!picked) err = 'Please pick a time.';
    else if (!name.value.trim()) { err = "Please enter the patient's name."; name.setAttribute('aria-invalid', 'true'); name.focus(); }
    else if (!phoneOk(phone.value)) { err = 'Please enter a 10-digit mobile number.'; phone.setAttribute('aria-invalid', 'true'); phone.focus(); }
    msg.classList.toggle('err', !!err);
    if (err) { msg.textContent = err; return; }
    var k = dept.value, s = SPECS[k], d = parseDate(date.value);
    var first = hm(s.sess[d.getDay()][0][0]);
    var num = Math.round((Number(picked) - first) / 20) + 1;
    if (num < 1) num = 1;
    var tok = s.letter + '-' + pad(num);
    var day = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    msg.textContent = 'Booked (demo): token ' + tok + ', ' + s.name + ', ' + day + ' at ' + label(Number(picked)) + '. Please come 10 minutes early. Nothing was sent anywhere.';
    tokenView.dataset.token = tok;
    tokenView.dataset.ring = String(Number(tokenView.dataset.ring || 0) + 1);
    send('bookcheck', tok);
    var sel = slotsEl.querySelector('[aria-checked="true"]'); if (sel) { sel.disabled = true; sel.setAttribute('aria-checked', 'false'); }
    picked = '';
  });

  /* Quick question */
  var ask = $('#ask');
  ask.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = $('#a-name'), p = $('#a-phone'), q = $('#a-q'), m = $('#ask-msg');
    [n, p, q].forEach(function (x) { x.removeAttribute('aria-invalid'); });
    var bad = !n.value.trim() ? n : (!phoneOk(p.value) ? p : (!q.value.trim() ? q : null));
    m.classList.toggle('err', !!bad);
    if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); m.textContent = bad === p ? 'Please enter a 10-digit mobile number.' : 'Please fill in this field.'; return; }
    m.textContent = 'Thank you, ' + n.value.trim().split(' ')[0] + '. The front desk will call you back (demo, nothing was sent).';
    ask.reset();
  });
})();
