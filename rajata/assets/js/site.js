// Rajata: the menu, silver lines that are laid in as you reach them, before and after, the forms, the finder, the projects, the plan, the workshop and the eight steps.
document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the menu sheet
const menu = $('#menu'), sheet = $('#sheet');
const shut = (back) => { sheet.hidden = true; menu.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-open'); if (back) menu.focus(); };
menu.addEventListener('click', () => { if (sheet.hidden) { sheet.hidden = false; menu.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-open'); $('a', sheet).focus({ preventScroll: true }); } else shut(true); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) shut(true); });
sheet.addEventListener('click', (e) => { if (e.target.closest('a')) shut(); });
function mark(k) { const sec = { courtyard: 'work', sky: 'work', board: 'work' }[k] || k; $$('[data-nav]').forEach((a) => a.dataset.nav === sec ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); }
// things that appear as they come into view
let io;
function watch(root) {
  if (io) io.disconnect();
  const els = $$('[data-inlay],.swatch', root);
  if (still || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('on')); return; }
  io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: 0.18 });
  els.forEach((e) => io.observe(e));
}
// before and after
function ba(root) {
  $$('[data-ba]', root).forEach((b) => {
    const r = $('input', b), set = (v) => { r.value = v; b.style.setProperty('--at', v + '%'); }, k = b.nextElementSibling;
    r.addEventListener('input', () => { set(r.value); $$('button', k).forEach((x) => x.setAttribute('aria-pressed', 'false')); });
    $$('[data-ba-go]', k).forEach((x) => x.addEventListener('click', () => {
      const to = +x.dataset.baGo, from = +r.value, t0 = performance.now(); $$('button', k).forEach((y) => y.setAttribute('aria-pressed', y === x ? 'true' : 'false'));
      if (still) return set(to); const go = (t) => { const p = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - p, 3); set(Math.round(from + (to - from) * e)); if (p < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
    }));
    $$('button', k).forEach((y) => y.setAttribute('aria-pressed', y.dataset.baGo === '50' ? 'true' : 'false'));
  });
}
// the enquiry: writes a message to copy; nothing is sent
function forms(root) {
  $$('[data-form]', root).forEach((f) => {
    const out = $('.msg', f), pre = $('pre', f), err = $('.err', f), ok = $('.copied', f);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const d = new FormData(f), name = (d.get('name') || '').trim(), phone = (d.get('phone') || '').trim();
      if (!name || !phone) { err.hidden = false; out.hidden = true; (name ? f.phone : f.name).focus(); return; }
      err.hidden = true; const want = d.getAll('want');
      const lines = [`Hello Rajata,`, ``, `I am ${name}. I would like a first visit for ${(d.get('kind') || 'a home').toLowerCase().replace('something else', 'a space')}${d.get('size') ? ` of ${d.get('size').toLowerCase()}` : ''}.`, `We would like to begin ${(d.get('when') || '').toLowerCase().replace(/^in /, 'in ')}.`];
      if (want.length) lines.push(`We are thinking of: ${want.join(', ').toLowerCase()}.`);
      if ((d.get('note') || '').trim()) lines.push('', d.get('note').trim());
      lines.push('', `Please call me on ${phone}${d.get('email') ? ` or write to ${d.get('email')}` : ''}.`, '', name);
      pre.textContent = lines.join('\n'); out.hidden = false; ok.textContent = ''; out.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    });
    $('.copy', f).addEventListener('click', async () => { try { await navigator.clipboard.writeText(pre.textContent); ok.textContent = 'Copied.'; } catch (e) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ok.textContent = 'Selected: press copy on your keyboard.'; } });
  });
}
// which service do I need
function finder(root) {
  const box = $('.finder', root); if (!box) return; const pick = {};
  const SAY = { arch: 'Architecture', int: 'Interior design', turn: 'Turnkey site work', furn: 'Furniture from our workshop' };
  $$('.q', box).forEach((q) => $$('[data-a]', q).forEach((b) => b.addEventListener('click', () => {
    pick[q.dataset.q] = b.dataset.a; $$('[data-a]', q).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    const res = $('.res', box), wait = $('.wait', box), n = Object.keys(pick).length;
    if (n < 3) { wait.hidden = false; wait.textContent = `${3 - n} more ${3 - n === 1 ? 'answer' : 'answers'} and you will see what you need.`; res.hidden = true; return; }
    const need = []; if (pick.where === 'plot') need.push('arch'); need.push('int'); if (pick.who === 'us') need.push('turn'); if (pick.furn === 'yes') need.push('furn');
    const note = pick.where === 'plot' ? 'With an empty plot, the architecture comes first: the rooms are planned before the walls stand.' : pick.where === 'lived' ? 'In a home you live in, we plan the work room by room, so you can stay or move out for the shortest time.' : 'A new shell is the easiest start: nothing to break, only to build.';
    const own = pick.who === 'own' ? ' Your contractor works from our drawings, and our designer visits the site every week.' : ' One site lead runs everything, and you have one person to call.';
    $('.res-l', box).innerHTML = need.map((k) => `<li><a data-svc="${k}">${SAY[k]}</a></li>`).join(''); $$('[data-svc]', box).forEach((a) => (a.href = '#' + a.dataset.svc));
    $('.res-n', box).textContent = note + own; wait.hidden = true; res.hidden = false; res.classList.remove('show'); void res.offsetWidth; res.classList.add('show'); const r = res.getBoundingClientRect(); if (r.bottom > innerHeight) scrollBy({ top: Math.min(r.bottom - innerHeight + 16, r.top - 90), behavior: still ? 'auto' : 'smooth' });
  })));
}
// projects: homes or workplaces
function filter(root) {
  const g = $('.gallery', root); if (!g) return;
  $$('[data-f]', g).forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.f; $$('[data-f]', g).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); let n = 0;
    $$('.card', g).forEach((c) => { const on = f === 'all' || c.dataset.k === f; c.classList.toggle('out', !on); c.classList.remove('in'); if (on) { n++; void c.offsetWidth; c.classList.add('in'); } });
    $('.count', g).textContent = f === 'all' ? 'Showing all six projects' : `Showing ${n} ${f === 'home' ? 'homes' : 'workplaces'}`;
  }));
}
// case study: three photographs and the plan that shows where each was taken
function viewer(root) {
  const v = $('.viewer', root); if (!v) return; const cams = $$('.cam', v);
  const show = (i) => { const fs = $$('[data-show]', v); fs.forEach((f) => (f.hidden = +f.dataset.show !== i)); const f = fs[i]; f.classList.remove('fade'); void f.offsetWidth; f.classList.add('fade'); $$('[data-shot]', v).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.shot === i ? 'true' : 'false')); cams.forEach((c) => c.classList.toggle('on', +c.dataset.cam === i)); };
  const fit = () => { const st = $('.stage', v).getBoundingClientRect(), top = $('header').getBoundingClientRect().bottom, th = $('.thumbs', v).getBoundingClientRect(); if (st.bottom > innerHeight && st.bottom - th.top < innerHeight - top) scrollBy({ top: st.bottom - innerHeight + 8, behavior: still ? 'auto' : 'smooth' }); };
  $$('[data-shot]', v).forEach((b) => b.addEventListener('click', () => { show(+b.dataset.shot); fit(); })); cams.forEach((c) => { c.style.cursor = 'pointer'; c.addEventListener('click', () => show(+c.dataset.cam)); }); show(0);
}
// the workshop: one sideboard in three stages
function bench(root) {
  const b = $('.bench', root); if (!b) return;
  $$('[data-stage]', b).forEach((x) => x.addEventListener('click', () => { const k = x.dataset.stage; $$('[data-stage]', b).forEach((y) => y.setAttribute('aria-pressed', y === x ? 'true' : 'false')); $$('[data-st]', b).forEach((s) => s.toggleAttribute('data-on', s.dataset.st === k)); $$('[data-tx]', b).forEach((p) => (p.hidden = p.dataset.tx !== k)); }));
}
// the eight steps beside the eight stages of a bidri vase
function steps(root) {
  const p = $('.proc', root); if (!p) return; const w = $('.vase-w', p), n = $$('[data-step]', p), prev = $('.prev', p), next = $('.next', p);
  const go = (i) => { w.dataset.stage = i; $$('[data-pane]', p).forEach((x) => (x.hidden = +x.dataset.pane !== i)); n.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.step === i ? 'true' : 'false')); prev.disabled = i === 0; next.disabled = i === 7; };
  n.forEach((b) => b.addEventListener('click', () => go(+b.dataset.step))); prev.addEventListener('click', () => go(Math.max(0, +w.dataset.stage - 1))); next.addEventListener('click', () => go(Math.min(7, +w.dataset.stage + 1)));
}
// the Enquire button at the corner steps aside when a form or the footer is on screen
const fl = $('.float');
function floatWatch() {
  const on = () => { const t = $$('[data-form],footer').some((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight - 60 && r.bottom > 60; }); fl.classList.toggle('away', t || document.body.dataset.page === 'contact'); };
  addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); on(); return on;
}
const floatNow = floatWatch();
function open(root) { watch(root); ba(root); forms(root); finder(root); filter(root); viewer(root); bench(root); steps(root); floatNow(); }
if (document.body.hasAttribute('data-preview')) {
  // the private preview holds the ten pages in one file and moves between them by #name
  const main = $('main'); let now = 'home'; const P = $$('template[id^=pg-]').map((t) => t.id.slice(3));
  const go = () => { const id = location.hash.slice(1); if (id === 'main') { main.focus(); return; } if (!P.includes(id)) { if (id && document.getElementById(id)) return; if (now === 'home') return; } const k = P.includes(id) ? id : 'home'; if (k === now) return; now = k; main.replaceChildren($('#pg-' + k).content.cloneNode(true)); document.body.dataset.page = k; mark(k); open(main); scrollTo(0, 0); };
  addEventListener('hashchange', go); open(main); go();
} else open(document);
