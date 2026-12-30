import { DEFS } from './kit.js?v=4';
import { Room, reduced, ROOMVIEW as RV, T } from './room.js?v=4';
import { ROOMS, IDS, ft, size, sqft } from './rooms.js?v=4';
import { layout } from './layout.js?v=4';
const PREVIEW = document.body.hasAttribute('data-preview'), main = document.getElementById('main');
const BASE = PREVIEW ? '' : document.body.dataset.page === 'home' ? '' : '../';
const href = (k, s) => PREVIEW ? '#' + k + (s ? '-' + s : '') : BASE + k + '/' + (s ? '#' + s : '');
document.body.insertAdjacentHTML('afterbegin', DEFS);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let bin = []; const keep = f => (bin.push(f), f);
const room = (el, def, o) => { const r = new Room(el, def, o); keep(() => r.destroy()); return r; };
const later = (f, ms) => { const t = setTimeout(f, ms); keep(() => clearTimeout(t)); return t; };
const seen = (el, f, th = .55, again) => { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { f(e.target); if (!again) io.unobserve(e.target); } else if (again) again(e.target); }), { threshold: th }); (Array.isArray(el) ? el : [el]).forEach(e => io.observe(e)); keep(() => io.disconnect()); };
const press = (box, attr, v) => $$(`[data-${attr}]`, box).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === v));

// ---------- home
function home() {
  const pic = $('#hero'), sq = $('#sq'), svg = $('#sqsvg'), living = ROOMS.living; let at = 0, live = false, raf;
  const r = room($('#heroroom'), living, { fit: 'cover', split: true, mode: 'split', cx: 325, a: reduced() ? RV : 0, label: 'A living room, half drawing and half finished', onfit: () => live && draw() });
  const span = () => [r.vb[0], r.vb[0] + r.vb[2]];
  function draw() { // the square's blade stands on the floor line and is marked in centimetres
    const w = pic.clientWidth, h = pic.clientHeight, k = r.scale, [a, b] = span(), x = a + (b - a) * at, px = at * w, fy = r.py(0), B = Math.max(16, Math.min(24, w * .024)), top = Math.max(0, fy - 270 * k); r.split(x);
    let t = ''; for (let z = 10; z <= 260; z += 10) { const y = fy - z * k; if (y < top + 4) break; const big = z % 50 === 0; t += `<path d="M0 ${y.toFixed(1)}h${big ? B * .55 : B * .28}"/>`; if (big && y > 58) t += `<text x="${B + 5}" y="${(y + 4).toFixed(1)}">${z}</text>`; }
    const L = Math.min(150, w * .28); for (let c = 10; c * k < L - 4; c += 10)t += `<path d="M${(B + c * k).toFixed(1)} ${fy}v${-(c % 50 === 0 ? B * .55 : B * .28)}"/>`;
    svg.setAttribute('width', L + B + 30); svg.setAttribute('height', h); svg.innerHTML = `<path class="st" d="M0 ${top}h${B}V${fy - B}h${L}v${B}H0z"/><g class="tk">${t}</g>`;
    sq.style.transform = `translateX(${px}px)`; sq.style.setProperty('--ky', `${Math.min(h - 40, fy * .52)}px`); sq.setAttribute('aria-valuenow', Math.round(at * 100)); sq.setAttribute('aria-valuetext', `${Math.round(at * 100)} percent finished`); sq.classList.toggle('lo', at < .16); sq.classList.toggle('hi', at > .82); }
  const go = v => { at = Math.max(0, Math.min(1, v)); draw(); };
  const slide = (to, ms) => { if (reduced()) return go(to); const f = at, t0 = performance.now(); const st = n => { const t = Math.min(1, (n - t0) / ms), e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; go(f + (to - f) * e); if (t < 1) raf = requestAnimationFrame(st); }; raf = requestAnimationFrame(st); };
  keep(() => cancelAnimationFrame(raf)); const stop = () => { cancelAnimationFrame(raf); };
  const start = () => { live = true; go(0); sq.classList.add('in'); slide(.6, 2400); };
  r.split(0); if (reduced()) { live = true; go(.6); sq.classList.add('in'); } else later(() => r.to(RV, 1700, start), 700);
  const pt = e => (e.clientX - pic.getBoundingClientRect().left) / pic.clientWidth; let drag = false;
  pic.addEventListener('pointerdown', e => { if (!live || e.button) return; drag = true; stop(); pic.setPointerCapture(e.pointerId); if (!e.target.closest('.sq')) slide(pt(e), 260); });
  pic.addEventListener('pointermove', e => { if (drag) { stop(); go(pt(e)); } }); const up = () => drag = false; pic.addEventListener('pointerup', up); pic.addEventListener('pointercancel', up);
  sq.addEventListener('keydown', e => { const d = { ArrowLeft: -.04, ArrowDown: -.04, ArrowRight: .04, ArrowUp: .04, PageDown: -.2, PageUp: .2 }[e.key]; if (!live) return; if (d) { e.preventDefault(); stop(); go(at + d); } if (e.key === 'Home') { e.preventDefault(); stop(); go(0); } if (e.key === 'End') { e.preventDefault(); stop(); go(1); } });
  const F = [['cafe', '#f3d5cb', ''], ['bedroom', '#1f3d44', 'dark'], ['kitchen', '#f6e6b4', '']];
  $('#feats').innerHTML = `<h2 class="vh">Selected projects</h2>` + F.map(([k, c, d], i) => `<article class="feat ${d} ${i % 2 ? 'flip' : ''}" style="--sheet:${c}"><a class="rmbox" href="${href('project', k)}" data-f="${k}" aria-label="${ROOMS[k].title}, see the project" style="aspect-ratio:${ROOMS[k].W + 2 * T}/${Math.max(ROOMS[k].D, ROOMS[k].H * .985 + ROOMS[k].D * .174) + 2 * T}"></a><div><p class="kind">${ROOMS[k].type}, ${size(ROOMS[k])}</p><h3>${ROOMS[k].title}</h3><p>${ROOMS[k].need}</p>${ROOMS[k].behind ? `<p class="side-note">Here you look at the main wall. ${ROOMS[k].behind}</p>` : ''}<a class="more" href="${href('project', k)}">See the ${ROOMS[k].type === 'Café' ? 'café' : ROOMS[k].type.toLowerCase()}</a></div></article>`).join('');
  const fr = {}; $$('[data-f]').forEach(el => fr[el.dataset.f] = room(el, ROOMS[el.dataset.f], { a: reduced() ? RV : 0, noline: true, label: ROOMS[el.dataset.f].title }));
  seen($$('[data-f]'), el => later(() => fr[el.dataset.f].to(RV, 1700), 450), .5);
  const L = layout('bedroom', 13 * 30.48, 12 * 30.48), ar = room($('#askroom'), L.def, { a: 0, mode: 'line', dims: true, feet: true, label: 'Plan of a bedroom with its measurements' }); void ar;
}

// ---------- projects
function projects() {
  const wall = $('#wall'); let view = 'room', kind = 'all'; const cards = {};
  wall.innerHTML = IDS.map(k => { const r = ROOMS[k]; return `<a class="card" href="${href('project', k)}" data-id="${k}" data-kind="${r.kind}" style="--w:${r.W + 2 * T};--h:${Math.max(r.D, r.H * .985 + r.D * .174) + 2 * T}"><div class="rmbox"></div><b>${r.name}</b><span>${r.type}, ${size(r)}</span></a>`; }).join('');
  $$('.card', wall).forEach((c, i) => { const r = cards[c.dataset.id] = room($('.rmbox', c), ROOMS[c.dataset.id], { a: reduced() ? RV : 0, noline: true, label: ROOMS[c.dataset.id].title }); r.i = i; });
  const scale = () => { const q = getComputedStyle(wall), w = wall.clientWidth - parseFloat(q.paddingLeft) - parseFloat(q.paddingRight) - .5, k = (w < 660 ? w / 826 : Math.min(1.05, (w - 24) / 1178)); wall.style.setProperty('--k', k); $('#metre').style.setProperty('--m', `${100 * k}px`); }; scale(); const ro = new ResizeObserver(scale); ro.observe(wall); keep(() => ro.disconnect());
  const near = c => { const b = c.getBoundingClientRect(); return b.bottom > -60 && b.top < innerHeight + 60; };
  const show = first => $$('.card', wall).forEach((c, i) => { const r = cards[c.dataset.id], a = view === 'plan' ? 0 : RV; if (first && !near(c)) return; clearTimeout(r.tm); r.tm = later(() => { if (view === 'plan') r.night(false); r.to(a, near(c) ? 1300 : 0, () => r.night(view === 'eve')); }, first ? 500 + i * 130 : i * 60); });
  show(true); if (!reduced()) seen($$('.card', wall), c => { const r = cards[c.dataset.id]; if (r.a === 0 && view !== 'plan') { clearTimeout(r.tm); r.tm = later(() => r.to(RV, 1300, () => r.night(view === 'eve')), 350); } }, .35);
  $('#views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; view = b.dataset.view; press($('#views'), 'view', view); show(); });
  $('#kinds').addEventListener('click', e => { const b = e.target.closest('[data-kind]'); if (!b) return; kind = b.dataset.kind; press($('#kinds'), 'kind', kind);
    const cs = $$('.card', wall), was = new Map(cs.filter(c => !c.hidden).map(c => [c, c.getBoundingClientRect()])); cs.forEach(c => c.hidden = kind !== 'all' && c.dataset.kind !== kind); $('h1').textContent = `${['', '', 'Two', '', 'Four', '', 'Six'][cs.filter(c => !c.hidden).length]} rooms at one scale`;
    const bar = $('.bar').getBoundingClientRect(), head = parseFloat(getComputedStyle($('.bar')).top) || 0; if (wall.getBoundingClientRect().top < bar.height + head) scrollTo({ top: scrollY + wall.getBoundingClientRect().top - bar.height - head - 12, behavior: 'instant' });
    cs.filter(c => !c.hidden).forEach(c => { const r = cards[c.dataset.id]; r.set(view === 'plan' ? 0 : RV); r.night(view === 'eve'); if (reduced()) return; const n = c.getBoundingClientRect(), o = was.get(c); c.animate(o ? [{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)` }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,.7,.2,1)' }); }); });
}

// ---------- one project
const NOTES = d => ({ plan: 'The plan, seen from above. Sizes in millimetres.', draw: `The main wall. Sizes in millimetres. ${d.behind || ''}`, room: `The main wall by day. ${d.behind || ''}`, eve: `The main wall with its own lamps on. ${d.behind || ''}` });
function project(id) {
  id = ROOMS[id] ? id : IDS[0]; const def = ROOMS[id], notes = NOTES(def), stage = $('#stage'); let step = 'room', mat = null, alt = 0;
  $('#ptitle').textContent = def.title; $('#facts').textContent = `${def.type}. ${size(def)}, ${sqft(def)}.`; $('#need').textContent = def.need; $('#answer').textContent = def.answer; document.title = `${def.name}, ${def.type.toLowerCase()} · Guniya Interiors | Websitopedia sample`;
  $$('[data-p]').forEach(a => a.dataset.p === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#note').textContent = notes.room; press($('#steps'), 'step', 'room');
  const r = room(stage, def, { a: reduced() ? RV : 0, dims: true, labels: true, label: def.title });
  const paint = () => { const v = def.alt[alt][1]; r.scheme(v); for (const k in def.vars) $('#mats').style.setProperty('--' + k, v[k] || (k === 'block' && v.wall && !v.block ? v.wall : def.vars[k])); };
  stage.style.setProperty('--ar', ((def.W + 2 * T + 40) / (r.extent().h + 56)).toFixed(3));
  const show = (s, ms = 1300) => { step = s; press($('#steps'), 'step', s); $('#note').textContent = notes[s]; if (s !== 'eve') r.night(false); r.mode(s === 'plan' || s === 'draw' ? 'line' : 'col'); r.to(s === 'plan' ? 0 : s === 'draw' ? 90 : RV, ms, () => { if (step === 'eve') r.night(true); }); };
  const pick = m => { mat = mat === m ? null : m; press($('#mats'), 'mat', mat); r.pick(mat); if (mat) { if (step !== 'room') show('room', 700); const q = def.mats.find(x => x[0] === mat); $('#note').textContent = `${q[1]}: ${q[2].toLowerCase()}.`; } else $('#note').textContent = notes[step]; };
  $('#alts').innerHTML = def.alt.map(([n, v], i) => { const g = k => v[k] || def.vars[k], c = def.id === 'cafe' ? ['wall', 'tile', 'fab'] : def.id === 'kitchen' ? ['paint', 'wall', 'tile'] : def.id === 'shop' ? ['wall', 'wood', 'floor'] : def.id === 'study' ? ['block', 'wall', 'fab'] : ['wall', 'fab', 'acc']; return `<button type="button" data-alt="${i}" aria-pressed="${!i}"><span aria-hidden="true">${c.map(k => `<i style="background:${g(k)}"></i>`).join('')}</span>${n}${i ? '' : '<small>chosen</small>'}</button>`; }).join('');
  $('#mats').innerHTML = def.mats.map(([k, n]) => `<button type="button" data-mat="${k}" aria-pressed="false"><i style="background:var(--${k})" aria-hidden="true"></i><b>${n}</b></button>`).join(''); paint();
  $('#steps').onclick = e => { const b = e.target.closest('[data-step]'); if (!b) return; if (mat) { mat = null; press($('#mats'), 'mat', null); r.pick(null); } show(b.dataset.step); };
  $('#alts').onclick = e => { const b = e.target.closest('[data-alt]'); if (!b) return; alt = +b.dataset.alt; press($('#alts'), 'alt', String(alt)); if (mat) pick(mat); if (step === 'plan' || step === 'draw') show('room', 900); paint(); };
  $('#mats').onclick = e => { const b = e.target.closest('[data-mat]'); if (b) pick(b.dataset.mat); };
  const i = IDS.indexOf(id), P = IDS[(i + IDS.length - 1) % IDS.length], N = IDS[(i + 1) % IDS.length];
  for (const [s, k, w] of [['#prev', P, 'Previous'], ['#next', N, 'Next']]) { $(s).href = href('project', k); $(s).innerHTML = `<small>${w}</small>${ROOMS[k].name}`; }
  if (!reduced()) later(() => { if (step === 'room' && r.a === 0) r.to(RV, 1700); }, 650);
}

// ---------- services
const ST = [['Visit and measure', 'We measure every wall, window and pipe, and photograph the room as it is.', 'An empty room and its true sizes'],
['Plan', 'We place the furniture and the paths between it, and you choose between two or three layouts.', 'Where everything goes, seen from above'],
['Drawings', 'Each wall is drawn with its heights, so the carpenter, the electrician and the tiler all work from one sheet.', 'The main wall with its heights. The chopping counter is behind you.'],
['Materials', 'You see and touch a sample of each finish before anything is ordered.', ''],
['Site work', 'Wiring and pipes first, then tiles, then paint, then cabinets and, last, the fittings. Each trade finishes before the next one starts.', ''],
['Handover', 'We come back in the evening, set the lamps with you and go through the list of small repairs.', 'The first evening. The chopping counter is behind you.']];
const WHO = [[1, 1, 1], [1, 1, 1], [1, 1, 1], ['You order from our list', 'You order from our list', 1], ['Your contractor', 'Your contractor, and we check', 1], ['Not included', 1, 1]];
function services() {
  const def = ROOMS.kitchen, ol = $('#stages'), note = $('#mnote'); let at = -1, tm, auto = !reduced(), run = [];
  ol.innerHTML = ST.map(([t, d], i) => `<li><button type="button" data-st="${i}" aria-expanded="false"><i>${i + 1}</i>${t}</button><p>${d}</p></li>`).join('');
  $('#whot').innerHTML = ST.map(([t], i) => `<tr><th scope="row">${t}</th>${WHO[i].map(v => v === 1 ? '<td class="y"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg><span>Guniya</span></td>' : `<td>${v}</td>`).join('')}</tr>`).join('');
  $('#kindl').innerHTML = [['Living rooms', 'living'], ['Bedrooms', 'bedroom'], ['Kitchens', 'kitchen'], ['Studies', 'study'], ['Cafés', 'cafe'], ['Shops', 'shop']].map(([t, k]) => `<li><a href="${href('project', k)}" style="--c:${ROOMS[k].vars.wall}">${t}<small>${ROOMS[k].name}</small></a></li>`).join('');
  const r = room($('#made'), def, { a: 90, mode: 'line', dims: true, labels: true, site: true, label: 'A kitchen at this stage of the work' }), its = $$('.it', r.svg), cl = r.svg.classList;
  const BARE = { wall: '#b9b3aa', floor: '#a7a199', floor2: '#a7a199' }, FLOOR = { wall: BARE.wall }, order = [['Wiring and water pipes go into the walls', '', BARE, 'pipes'], ['The walls are closed, then the wall and floor are tiled', 'tiles', FLOOR, 'notskirt'], ['The walls are painted', '', {}, ''], ['Cabinets, counter, sink, hob and hood go in', 'base,tall,wallcab,hood', {}, ''], ['Shelf, tap and lamp are fitted', 'shelf,tap,hob,pendant,bowl', {}, '']];
  const t = (f, ms) => { const h = setTimeout(f, reduced() ? 0 : ms); run.push(h); }; keep(() => { run.forEach(clearTimeout); clearTimeout(tm); });
  function go(i) {
    run.forEach(clearTimeout); run = []; at = i; $$('li', ol).forEach((l, k) => { l.classList.toggle('on', k === i); $('button', l).setAttribute('aria-expanded', k === i); }); note.textContent = ST[i][2];
    r.pick(null); r.night(false); cl.remove('build', 'raw', 'pipes', 'notskirt'); if (i !== 4) r.scheme({}); its.forEach(x => x.classList.remove('wait')); cl.toggle('bare', i === 0); const ms = 1300;
    if (i === 0) { r.mode('line'); r.to(90, ms); } if (i === 1) { r.mode('line'); r.to(0, ms); } if (i === 2) { r.mode('line'); r.to(90, ms); }
    if (i === 3) { r.mode('col'); const M = [['paint', 'Painted shutters'], ['stone', 'Quartz counter'], ['tile', 'Glazed wall tile'], ['floor', 'Chequered floor tile']]; r.pick('paint'); note.textContent = M[0][1]; r.to(RV, 700); M.slice(1).forEach(([m, w], k) => t(() => { r.pick(null); r.pick(m); note.textContent = w; }, 1300 * (k + 1))); t(() => { r.pick(null); note.textContent = 'All the finishes together'; }, 1300 * 4); }
    if (i === 4) { r.mode('col'); r.scheme(BARE); cl.add('raw', 'notskirt'); its.forEach(x => { if (!x.classList.contains('t-window')) x.classList.add('wait'); }); r.to(RV, 500); note.textContent = 'The bare room: grey plaster and a concrete floor';
      const put = ([w, g, v, c]) => { note.textContent = w; cl.remove('pipes', 'notskirt'); if (c) cl.add(c); r.scheme(v); its.forEach(x => g.split(',').some(q => q && x.classList.contains('t-' + q)) && x.classList.remove('wait')); };
      if (reduced()) { put(order[1]); its.forEach(x => x.classList.remove('wait')); r.scheme({}); cl.remove('raw', 'notskirt'); note.textContent = 'Wiring, tiles, paint, cabinets, fittings: everything is in place'; }
      else { void r.svg.getBoundingClientRect(); cl.add('build'); order.forEach((o, k) => t(() => put(o), 1300 + 1500 * k)); t(() => { cl.remove('raw'); its.forEach(x => x.classList.remove('wait')); note.textContent = 'Everything is in place. The chopping counter is behind you.'; }, 1300 + 1500 * 5); } }
    if (i === 5) { r.mode('col'); r.to(RV, 500, () => t(() => at === 5 && r.night(true), 350)); }
    clearTimeout(tm); if (auto && i < 5) tm = setTimeout(() => auto && go(i + 1), [3600, 4200, 4200, 6800, 11200][i]);
  }
  ol.onclick = e => { const b = e.target.closest('[data-st]'); if (b) { auto = false; go(+b.dataset.st); } };
  if (reduced()) go(0); else { cl.add('bare'); r.mode('line'); $('li', ol).classList.add('on'); note.textContent = ST[0][2]; seen($('#made'), () => { if (at < 0) go(0); }, .4); }
}

// ---------- studio and enquiry
const S0 = { t: 'bedroom', w: 13, d: 12, s: 'Design and site visits', n: '', v: 'plan' }; let form = { ...S0 };
const TYPE = { living: 'living room', bedroom: 'bedroom', kitchen: 'kitchen', study: 'study' };
function studio() {
  // the corner: the side wall leans out by 2 degrees, so a 240 cm wardrobe is 8 cm away at its far end (240 x tan 2 = 8.4)
  const g = Math.tan(2 * Math.PI / 180) * 240, sv = $('#corner'), X0 = 46, Y0 = 30, gap = `M${X0} ${Y0}L${X0 + 240} ${Y0}L${X0 + 240} ${Y0 - g}z`;
  sv.innerHTML = `<path class="wl" d="M${X0 - 14} ${Y0 - 14}L${X0 + 270} ${(Y0 - 14 - g * 284 / 240).toFixed(1)}V${(Y0 - g * 270 / 240).toFixed(1)}L${X0} ${Y0}V${Y0 + 148}H${X0 - 14}z"/><path class="gp" d="${gap}"/><g class="wd"><rect x="${X0}" y="${Y0}" width="240" height="60"/><path d="M${X0 + 80} ${Y0}v60M${X0 + 160} ${Y0}v60M${X0 + 8} ${Y0 + 30}h224"/><text x="${X0 + 120}" y="${Y0 + 82}">Wardrobe, 2400 mm long</text></g>
  <path class="fil" d="${gap}"/><g class="gn"><path d="M${X0} ${Y0}h150v14H${X0 + 14}v96H${X0}z"/>${Array.from({ length: 13 }, (_, k) => `<path class="tk" d="M${X0 + 20 + k * 10} ${Y0 + 14}v-${k % 5 === 3 ? 8 : 5}"/>`).join('')}${Array.from({ length: 9 }, (_, k) => `<path class="tk" d="M${X0 + 14} ${Y0 + 24 + k * 10}h-${k % 5 === 3 ? 8 : 5}"/>`).join('')}</g>
  <g class="ms"><path d="M${X0 + 252} ${Y0 - g}V${Y0}M${X0 + 247} ${Y0 - g}h10M${X0 + 247} ${Y0}h10"/><text x="${X0 + 262}" y="${Y0 - 1}">84 mm</text></g>`;
  const CN = ['The guniya sits tight on the left wall. The top wall runs away from it by 2 degrees.', 'At the far end of a 2.4 m wardrobe, that is a gap of 84 mm.', 'A strip cut to the same slope closes the gap, and the wardrobe looks built in.'];
  let ct; const corner = i => { sv.dataset.c = i; press($('#csteps'), 'c', String(i)); $('#cnote').textContent = CN[i]; }; corner(0);
  if (!reduced()) seen($('.corner'), () => { ct = later(() => { corner(1); ct = later(() => corner(2), 4200); }, 4200); }, .6);
  $('#csteps').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { clearTimeout(ct); corner(+b.dataset.c); } };

  const box = $('#yours'); let r; const yw = $('#yw'), yd = $('#yd');
  const msg = () => `Hello Guniya, I'd like to talk about a ${TYPE[form.t]} of about ${form.w} ft x ${form.d} ft (${form.w * form.d} sq ft). I'm looking for: ${form.s.toLowerCase()}.${form.n.trim() ? ' ' + form.n.trim().replace(/([^.!?])$/, '$1.') : ''}`;
  const words = () => { $('#ymsg').textContent = msg(); $('#ycop').textContent = ''; };
  let behind = ''; const pose = ms => { $('#ynote2').textContent = form.v === 'plan' ? 'Your room, seen from above.' : `The main wall, as you would see it. ${behind}`; r.mode(form.v === 'plan' ? 'line' : 'col'); r.to(form.v === 'plan' ? 0 : RV, ms); };
  const build = () => { const L = layout(form.t, form.w * 30.48, form.d * 30.48), a = r ? r.a : 0; behind = L.behind; if (r) r.destroy(); r = new Room(box, L.def, { a: Math.round(a) === RV || a === 0 ? (form.v === 'plan' ? 0 : RV) : a, mode: form.v === 'plan' ? 'line' : 'col', dims: true, feet: true, label: `Your ${TYPE[form.t]}, ${form.w} by ${form.d} feet` }); pose(500); $('#ywo').textContent = `${form.w} ft`; $('#ydo').textContent = `${form.d} ft`; $('#fits').textContent = `${form.w * form.d} sq ft. ${L.text}`; words(); };
  keep(() => r && r.destroy()); yw.value = form.w; yd.value = form.d; $('#ynote').value = form.n; press($('#ytype'), 't', form.t); press($('#yscope'), 's', form.s); press($('#yview'), 'y', form.v); build();
  yw.oninput = () => { form.w = +yw.value; build(); }; yd.oninput = () => { form.d = +yd.value; build(); };
  $('#ytype').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { form.t = b.dataset.t; press($('#ytype'), 't', form.t); build(); } };
  $('#yscope').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { form.s = b.dataset.s; press($('#yscope'), 's', form.s); words(); } };
  $('#yview').onclick = e => { const b = e.target.closest('[data-y]'); if (b) { form.v = b.dataset.y; press($('#yview'), 'y', form.v); pose(1500); } };
  $('#ynote').oninput = e => { form.n = e.target.value; words(); };
  $('#ycopy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(msg()); ok = true; } catch { const s = getSelection(), q = document.createRange(); q.selectNodeContents($('#ymsg')); s.removeAllRanges(); s.addRange(q); try { ok = document.execCommand('copy'); } catch { } } $('#ycop').textContent = ok ? 'Copied' : 'Selected, now copy it'; };
}
const PAGE = { home, projects, project, services, studio };

// ---------- menu and moving between pages
let cur; const nav = $('#nav'), burger = $('#burger');
const menu = on => { document.body.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); burger.textContent = on ? 'Close' : 'Menu'; };
burger.onclick = () => menu(!document.body.classList.contains('open')); addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('open')) { menu(false); burger.focus(); } });
nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
const sweep = () => { main.classList.remove('in'); void main.offsetWidth; main.classList.add('in'); };
const mark = (page, enq) => { document.body.dataset.page = page; $$('[data-nav]').forEach(a => { const on = a.dataset.nav === (enq ? 'enquire' : page) || (page === 'project' && a.dataset.nav === 'projects'); on ? a.setAttribute('aria-current', a.dataset.nav === 'projects' && page === 'project' ? 'true' : 'page') : a.removeAttribute('aria-current'); }); if (page !== 'project') $$('[data-p]').forEach(a => a.removeAttribute('aria-current')); };
const toEnq = () => { const s = $('#enquire'); s && scrollTo({ top: s.getBoundingClientRect().top + scrollY - (innerWidth < 900 ? 56 : 0), behavior: 'instant' }); };
if (PREVIEW) {
  history.scrollRestoration = 'manual'; const pos = {}; let clicked = false, last = '';
  document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) clicked = true; }, true); addEventListener('scroll', () => { pos[last] = scrollY; }, { passive: true });
  $('.skip').onclick = e => { e.preventDefault(); main.focus(); };
  const route = first => {
    const h = location.hash.slice(1) || 'home', [p, sub] = h.split('-'), enq = p === 'enquire', page = enq ? 'studio' : PAGE[p] ? p : 'home', same = page === cur && page === 'studio', y = clicked || first ? 0 : pos[h] || 0; clicked = false;
    const swap = () => { last = h; if (!same) { bin.forEach(f => f()); bin = []; const t = $('#pg-' + page); main.innerHTML = ''; main.append(t.content.cloneNode(true)); document.title = t.dataset.title; cur = page; PAGE[page](sub); } mark(page, enq); scrollTo({ top: y, behavior: 'instant' }); if (enq && !y) { toEnq(); setTimeout(toEnq, 60); } };
    swap(); if (!first && !same) sweep();
  };
  addEventListener('hashchange', () => route()); route(true);
} else {
  sweep(); cur = document.body.dataset.page; const sub = () => location.hash.slice(1); PAGE[cur](sub()); mark(cur, cur === 'studio' && sub() === 'enquire');
  if (cur === 'project') addEventListener('hashchange', () => { bin.forEach(f => f()); bin = []; project(sub()); scrollTo({ top: 0, behavior: 'instant' }); sweep(); });
  if (cur === 'studio') { if (sub() === 'enquire') document.fonts.ready.then(toEnq); addEventListener('hashchange', () => { mark('studio', sub() === 'enquire'); sub() === 'enquire' ? toEnq() : scrollTo(0, 0); }); }
}
// preview only: keeps what was typed when a new version loads
window.claude?.hot?.snapshot(() => ({ form })); window.claude?.hot?.ready?.(d => { if (d?.form) { form = { ...S0, ...d.form }; if (cur === 'studio') { bin.forEach(f => f()); bin = []; studio(); } } });
