/* Vidyankura Learning Centre (sample): menu, pop-up book subjects, course
   tabs, fee estimate and the demo class form. Nothing is sent. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inr = (n) => '\u20b9' + Math.round(n).toLocaleString('en-IN');

  // menu
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  menuBtn?.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  $$('#menu a').forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  // pop-up book in the hero (it turns its own pages until someone taps)
  const MODES = {
    school: '<b>Classes 6 to 10.</b> Maths, Science, Social and English for State board and CBSE students, explained until the basics are clear.',
    exams: '<b>Intermediate with EAMCET, JEE and NEET.</b> MPC and BiPC classes with a mock test every Sunday in the real exam pattern.',
    english: '<b>Spoken English.</b> For students, job seekers and homemakers. Speak in every class, from saying hello to facing an interview.',
    computers: '<b>Computer skills.</b> Typing, Word, Excel, using the internet safely, and a first taste of coding in Python.',
  };
  const order = Object.keys(MODES);
  const hero = $('.hero'), heroView = $('[data-view="book"]'), modeText = $('#mode-text');
  const modeBtns = $$('.mode-btns button');
  let auto = !reduce, timer = 0, mode = 'school';
  function setMode(m) {
    mode = m;
    hero.dataset.mode = m; heroView.dataset.mode = m;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    modeText.innerHTML = MODES[m];
    changed();
  }
  function next() {
    timer = setTimeout(() => {
      if (!auto) return;
      if (!document.hidden) setMode(order[(order.indexOf(mode) + 1) % order.length]);
      next();
    }, 5600);
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); setMode(b.dataset.mode); }));
  if (auto) next();

  // courses and the classroom
  const COURSES = {
    school: { name: 'Classes 6 to 10', text: 'Daily tuition in Maths, Science, Social and English for State board and CBSE students. Small batches, so every student gets asked and every question gets answered.', who: 'Students of Class 6 to 10', when: 'Mon\u2013Sat, 5 to 7 PM', batch: 'Up to 20', fee: 2500, has: ['Worksheets every day', 'Sunday test', 'Homework help'] },
    inter: { name: 'Intermediate + entrance', text: 'MPC and BiPC for first and second year Intermediate, with coaching for EAMCET, JEE Main and NEET. Board syllabus and entrance practice go side by side.', who: 'Intermediate 1st and 2nd year', when: 'Daily, 6 to 8 AM + weekend tests', batch: 'Up to 25', fee: 6000, has: ['Mock test every Sunday', 'Previous papers', 'Doubt hour daily'] },
    english: { name: 'Spoken English', text: 'Three months of speaking practice: introducing yourself, daily conversation, phone calls, group discussion and interviews. Explained in Telugu or Hindi when it helps.', who: 'Students, job seekers, homemakers', when: 'Mon, Wed, Fri, 7 to 8 PM', batch: 'Up to 12', fee: 3000, has: ['Speak in every class', 'Mock interviews', 'Certificate at the end'] },
    computers: { name: 'Computer skills', text: 'From switching on to working with confidence: typing, Word, Excel, email, using the internet safely, and a first coding course in Python for school students.', who: 'Anyone from Class 6 up', when: 'Sat and Sun, 10 AM to 1 PM', batch: 'Up to 15', fee: 2000, has: ['A computer for each student', 'Typing practice', 'Small projects'] },
  };
  const coursesSec = $('#courses'), classView = $('[data-view="classroom"]'), cc = $('#course-card');
  const tabs = $$('[data-course][role="tab"]');
  tabs.forEach((b) => b.addEventListener('click', () => {
    const c = COURSES[b.dataset.course];
    coursesSec.dataset.course = b.dataset.course; classView.dataset.course = b.dataset.course;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    cc.querySelector('[data-f="name"]').textContent = c.name;
    cc.querySelector('[data-f="text"]').textContent = c.text;
    cc.querySelector('[data-f="who"]').textContent = c.who;
    cc.querySelector('[data-f="when"]').textContent = c.when;
    cc.querySelector('[data-f="batch"]').textContent = c.batch;
    cc.querySelector('[data-f="fee"]').textContent = `${inr(c.fee)} a month`;
    cc.querySelector('[data-f="has"]').innerHTML = c.has.map((h) => `<li>${h}</li>`).join('');
    changed();
  }));
  // arrow keys move between tabs
  $('.tabs')?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); n.click();
  });

  // fee estimate
  const calc = $('#calc'), out = $('#calc-out');
  function estimate() {
    const fee = +calc.course.value, months = +calc.months.value;
    $('#o-months').textContent = `${months} month${months > 1 ? 's' : ''}`;
    let off = 0;
    if (calc.sibling.checked) off += 0.10;
    if (calc.upfront.checked && months >= 6) off += 0.05;
    calc.upfront.disabled = months < 6;
    calc.upfront.closest('label').style.opacity = months < 6 ? 0.5 : 1;
    const gross = fee * months, net = gross * (1 - off);
    out.innerHTML = `${inr(fee)} a month &times; ${months}${off ? ` &minus; ${Math.round(off * 100)}%` : ''}<b>${inr(net)}</b><small>Sample fee for ${months} month${months > 1 ? 's' : ''}${off ? `, you save ${inr(gross - net)}` : ''}.</small>`;
  }
  calc.addEventListener('input', estimate); calc.addEventListener('change', estimate);
  estimate();

  // demo class form
  const form = $('#demo-form'), msg = $('#form-msg'), seed = $('[data-view="seed"]');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  form.day.min = iso(new Date(today.getTime() + 864e5));
  form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let bad = null;
    for (const f of [form.name, form.day, form.phone]) {
      const ok = f.value.trim() !== '' && (f !== form.phone || f.value.replace(/\D/g, '').length >= 10);
      if (!ok) { f.setAttribute('aria-invalid', 'true'); bad ||= f; } else f.removeAttribute('aria-invalid');
    }
    if (bad) { msg.className = 'form-msg err'; msg.textContent = 'Please fill in the student\u2019s name, a day and a 10-digit phone number.'; bad.focus(); return; }
    msg.className = 'form-msg ok';
    msg.textContent = `Thank you. This is a demo, so nothing was sent; on the real site the centre would call to confirm ${form.name.value.trim().split(' ')[0]}\u2019s free demo class.`;
    seed.dataset.done = '0'; changed();
    requestAnimationFrame(() => { seed.dataset.done = '1'; changed(); });
  });
})();
