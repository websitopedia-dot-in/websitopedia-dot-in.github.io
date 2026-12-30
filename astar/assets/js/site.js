// Astar. Everything changes at once, in place; nothing moves by itself.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ROOMS = JSON.parse($('#rooms').textContent), main = $('#main'), look = $('#look');
const press = (all, b) => all.forEach((x) => x.setAttribute('aria-pressed', x === b));
const imgBase = $('main img').getAttribute('src').replace(/[^/]*$/, '');
let shots = [], at = 0;

function bind(page) {
  // home: the same door on another room
  const doors = $$('[data-door]', main);
  const cache = {};
  doors.forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.door, [n, c, kind, href] = ROOMS[k], im = $('.door', main), next = cache[k] || (cache[k] = new Image());
    press(doors, b); document.body.style.setProperty('--pc', `var(--${k})`); document.body.style.setProperty('--pt', k === 'haldi' ? '#2d2108' : '#fff');
    $('#now').textContent = `${n}, ${c}: ${/^[AEIOU]/.test(kind) ? 'an' : 'a'} ${kind[0].toLowerCase()}${kind.slice(1)}.`; $('#go').href = href;
    const show = () => { if (b.getAttribute('aria-pressed') === 'true') { im.srcset = next.srcset; im.src = next.src; im.alt = `A plain white wall with two open doors, and a ${n} ${kind.toLowerCase()} behind them`; } };
    if (!next.src) { next.sizes = im.sizes; next.srcset = im.srcset.replaceAll(/\w+-door/g, `${k}-door`); next.src = `${imgBase}${k}-door.webp`; }
    next.complete ? show() : next.addEventListener('load', show, { once: true });
  }));
  // pictures that open larger
  const all = $$('[data-open]', main);
  all.forEach((b) => b.addEventListener('click', () => {
    const room = b.closest('.room'); shots = room ? $$('[data-open]', room) : [b]; at = shots.indexOf(b); showShot(); look.showModal();
  }));
  // services: what is planned in each room
  const tabs = $$('[data-plan]', main);
  tabs.forEach((b) => b.addEventListener('click', () => { press(tabs, b); $$('.plan', main).forEach((u) => { u.hidden = u.id !== 'plan-' + b.dataset.plan; }); }));
  // contact: the letter
  $$('.letter [data-r], .letter [data-c]', main).forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true', all = 'the whole place';
    if (on && b.dataset.r) $$('.letter [data-r]', main).forEach((x) => { if ((x.dataset.r === all) !== (b.dataset.r === all)) x.setAttribute('aria-pressed', false); }); // the whole place, or some rooms
    b.setAttribute('aria-pressed', on); stale(); }));
  const f = $('#letter', main);
  if (f) { f.addEventListener('input', stale); f.addEventListener('submit', copy); restore(); f.addEventListener('input', save); f.addEventListener('click', save); }
}
function showShot() {
  const b = shots[at], im = $('img', b), room = b.closest('.room');
  $('#look-i').src = im.getAttribute('src'); $('#look-i').alt = im.alt;
  const fr = $('.frame', look), mid = () => { fr.scrollLeft = (fr.scrollWidth - fr.clientWidth) / 2; $('#look-h').hidden = fr.scrollWidth <= fr.clientWidth + 4; }; $('#look-i').onload = mid; requestAnimationFrame(mid);
  $('#look-t').textContent = room ? `${room.dataset.room}, picture ${at + 1} of ${shots.length}` : 'Six colours on a bare wall'; $('.turn', look).hidden = shots.length < 2;
}
const turn = (d) => { if (shots.length > 1) { at = (at + d + shots.length) % shots.length; showShot(); } };
$('#look-x').onclick = () => look.close(); $('#look-p').onclick = () => turn(-1); $('#look-n').onclick = () => turn(1);
look.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
look.addEventListener('close', () => { shots[at] && shots[at].focus({ preventScroll: false }); });

const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const val = (i) => $('#' + i).value.trim();
const chosen = (s) => $$(s + '[aria-pressed=true]', main);
function letter() {
  const rooms = chosen('[data-r]').map((b) => b.dataset.r), cols = chosen('[data-c]').map((b) => b.dataset.c), city = val('l-city'), name = val('l-name'), ph = val('l-phone');
  return ['Dear Astar,', '', `${name ? `My name is ${name}. ` : ''}I have ${val('l-kind')}${city ? ` in ${city}` : ''}, and it is ${val('l-state')}.`,
    ...(rooms.length ? [`I would like help with ${list(rooms)}.`] : []), ...(cols.length ? [`I am drawn to ${list(cols)}.`] : []),
    `Please call me${ph ? ` on ${ph}` : ''} ${val('l-when')}.`].join('\n');
}
function stale() { const s = $('#sent'); if (s) { s.textContent = ''; $('#plain').hidden = true; } }
function copy(e) {
  e.preventDefault(); const t = letter(), s = $('#sent'), p = $('#plain'), miss = [['l-name', 'your name'], ['l-phone', 'your phone number']].filter(([i]) => !val(i));
  if (miss.length) { s.textContent = `Please add ${list(miss.map((m) => m[1]))} first.`; $('#' + miss[0][0]).focus(); return; }
  p.value = t; p.hidden = false;
  const ok = () => { s.textContent = 'Copied. Paste it into WhatsApp or an email.'; }, no = () => { s.textContent = 'Select the letter below and copy it.'; p.focus(); p.select(); };
  try { navigator.clipboard.writeText(t).then(ok, no); } catch { no(); }
}
// what was typed comes back after a reload, in this browser tab only
const F = ['l-name', 'l-kind', 'l-city', 'l-state', 'l-phone', 'l-when'];
function save() { try { sessionStorage.setItem('astar', JSON.stringify([F.map((i) => $('#' + i).value), $$('.letter [aria-pressed]').map((b) => b.getAttribute('aria-pressed'))])); } catch { /* fine without */ } }
function restore() { try { const d = JSON.parse(sessionStorage.getItem('astar')); if (d) { F.forEach((i, n) => { if (d[0][n]) $('#' + i).value = d[0][n]; }); $$('.letter [aria-pressed]').forEach((b, n) => b.setAttribute('aria-pressed', d[1][n])); } } catch { /* fine without */ } }

if (document.body.hasAttribute('data-preview')) {
  // the private preview holds the five pages in one file and moves between them by #name
  let now = 'home';
  const go = (first) => {
    const id = location.hash.slice(1), page = ROOMS[id] ? ($(`#pg-residential`).content.querySelector('#' + id) ? 'residential' : 'commercial') : $('#pg-' + id) ? id : id === 'main' ? now : 'home';
    if (id === 'main') { main.focus(); return; }
    if (look.open) look.close();
    if (page !== now) { now = page; main.replaceChildren($('#pg-' + page).content.cloneNode(true)); document.body.dataset.page = page; document.body.removeAttribute('style'); $$('header nav a').forEach((a) => a.dataset.nav === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); bind(page); }
    if (first && !id) return;
    ROOMS[id] ? $('#' + id, main).scrollIntoView() : scrollTo(0, 0);
  };
  addEventListener('hashchange', () => go()); bind('home'); go(true);
} else bind(document.body.dataset.page);
}
