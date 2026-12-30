// One room, drawn from the measurements in rooms.js. a = how far the plan has stood up: 0 flat on the table, 90 a straight front view.
// A floor length y shows as y*cos(a) and a height z as z*sin(a), which is a true parallel projection at every step in between.
import { K, FLAT, R, P, E, S, G, X, C } from './kit.js?v=4';
export const T = 11, ROOMVIEW = 80; const rad = a => a * Math.PI / 180;
K.block = i => ({ f: R(0, 0, i.w, i.h, 'block'), t: '' });
K.trial = i => ({ f: '', t: R(0, 0, i.w, i.d, 'wall', 30) + S(`M0 0H${i.w}M0 0V${i.d}M${i.w / 2} 0V${i.d}M${i.w} 0V${i.d}`, 'line', 0, 4) + [0, 1].map(k => R(i.w * (.09 + k * .5), -3, i.w * .32, 6, 'acc') + R(i.w * (.12 + k * .5), i.d - 34, i.w * .26, 26, 'wood', 10, 2)).join('') });
K.till = i => ({ f: '', t: R(0, 0, i.w, i.d, 'wood', 8, 2) + R(12, 12, 28, 22, 'line', 20, 2) });
// height at which each piece's view from above belongs while the plan stands up
const TOPAT = { sofa: 43, armchair: 42, chair: 46, chairback: 46, bench: 46, shelf: 3 };
const SHADOW = new Set(['bookcase', 'folds', 'wallcab', 'tall', 'headboard', 'menu', 'pinboard']);
// wiring and pipes, drawn on the bare wall for the site work stage (x, z in cm)
const SERVICES = H => { const y = z => H - z, box = (x, z) => R(x - 5, y(z) - 4, 10, 8, 'white') + S(`M${x - 2} ${y(z)}h.1M${x + 2} ${y(z)}h.1`, 'line', 0, 1.6); return `<g class="serv">${S(`M0 ${y(262)}H424M74 ${y(262)}V${y(H)}M150 ${y(262)}V${y(114)}M210 ${y(262)}V${y(222)}M350 ${y(262)}V${y(114)}M424 ${y(262)}V${y(50)}`, 'wire', 0, 2.2)}${box(150, 114)}${box(210, 222)}${box(350, 114)}${box(424, 50)}${S(`M0 ${y(50)}H66V${y(62)}`, 'pipe', 0, 3)}${S(`M0 ${y(34)}H84V${y(46)}`, 'waste', 0, 5)}</g>`; };
let uid = 0;
export const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches || /[?&]still/.test(location.search);
const mm = v => String(Math.round(v * 10));

export class Room {
  constructor(el, def, o = {}) {
    this.el = el; this.r = def; this.o = o; this.id = 'r' + uid++; this.a = 0; this.evening = false; this.q = this.qt = o.mode === 'line' ? 0 : 1; // q: 0 leaves room for measurements, 1 fills the frame
    const { W, H, D } = def, id = this.id;
    const items = def.items.map((i, k) => ({ ...i, k })).filter(i => !(o.hide && o.hide(i)));
    this.items = [...items]
      .sort((p, q) => (q.t === 'rug') - (p.t === 'rug') || (p.y + p.d) - (q.y + q.d) || p.z - q.z);
    const checks = () => { let d = ''; for (let y = 0; y < D; y += 30)for (let x = (y / 30) % 2 * 30; x < W; x += 60)d += `M${x} ${y}H${Math.min(W, x + 30)}V${Math.min(D, y + 30)}H${x}z`; return `<path class="tx m-floor" d="${d}" style="fill:var(--floor2)"/>`; };
    const fl = def.floorP.map(p => p === 'check' ? checks() : p === 'big30' ? '' : X(0, 0, W, D, p, p === 'big' ? .9 : 1, 0, 'floor')).join('');
    const layer = () => `<g data-floor>${R(0, 0, W, D, 'floor')}${fl}${this.items.filter(i => !i.z && i.t !== 'rug' && !['art', 'tiles', 'block', 'curtain', 'window', 'niche'].includes(i.t)).map(i => `<ellipse class="tx${i.cut ? ' cutt' : ''}" cx="${i.x + i.w / 2}" cy="${i.y + i.d * .62}" rx="${i.w * .62}" ry="${i.d * .62 + 6}" fill="url(#g-sh)"/>`).join('')}</g>` +
      `<g data-wall>${R(0, 0, W, H, 'wall')}${G(0, 0, W, H, 'day')}${this.items.filter(i => SHADOW.has(i.t)).map(i => `<rect class="tx sh wsh" x="${i.x + 5}" y="${H - i.z - i.h + 5}" width="${i.w}" height="${i.h}"/>`).join('')}${o.site ? SERVICES(H) : ''}${R(0, H - 9, W, 9, 'trim', -4, 0, 'skirt')}</g>` +
      this.items.map(i => `<g data-k="${i.k}" class="it t-${i.t}${i.cut ? ' cutt' : ''}"><g class="tp">${K[i.t](i).t}</g><g class="fr">${K[i.t](i).f}</g></g>`).join('');
    const lamps = (def.lamps || []).map(l => { const y = l.y * Math.cos(rad(ROOMVIEW)) - l.z * Math.sin(rad(ROOMVIEW)); return { ...l, sy: y }; });
    const eve = `<mask id="${id}m" maskUnits="userSpaceOnUse" x="-20" y="${-H - 20}" width="${W + 40}" height="${H + D + 40}"><rect x="-20" y="${-H - 20}" width="${W + 40}" height="${H + D + 40}" fill="#fff"/>${lamps.map(l => `<ellipse cx="${l.x}" cy="${l.sy}" rx="${l.r}" ry="${l.r}" fill="url(#g-hole)"/>`).join('')}</mask><g class="eve"><rect class="dark" x="-6" y="${-H - 6}" width="${W + 12}" height="${H + D}" mask="url(#${id}m)"/>${lamps.map(l => `<ellipse class="pool" cx="${l.x}" cy="${l.sy}" rx="${l.r}" ry="${l.r}" fill="url(#g-pool)"/>`).join('')}</g>`;
    const door = (def.doors || []).map(d => { const w = d.k === 'win'; if (d.s === 'b') return `<g transform="translate(${d.at} ${D})"><rect class="gap" x="0" y="-.5" width="${d.len}" height="${T + 1}"/>${w ? `<path class="ow" d="M0 0V${T}M${d.len} 0V${T}M0 ${T * .35}H${d.len}M0 ${T * .7}H${d.len}"/>` : `<path class="ow" d="M0 0V${-d.len}M0 ${-d.len}A${d.len} ${d.len} 0 0 1 ${d.len} 0"/><path class="ow leaf" d="M0 0V${-d.len}"/>`}</g>`;
      const q = d.s === 'l' ? `translate(0 ${d.at})` : `translate(${W} ${d.at + d.len}) rotate(180)`; return `<g transform="${q}"><rect class="gap" x="${-T - .5}" y="0" width="${T + 1}" height="${d.len}"/>${w ? `<path class="ow" d="M0 0H${-T}M0 ${d.len}H${-T}M${-T * .35} 0V${d.len}M${-T * .7} 0V${d.len}"/>` : `<path class="ow" d="M${d.len} 0A${d.len} ${d.len} 0 0 1 0 ${d.len}"/><path class="ow leaf" d="M0 0H${d.len}"/>`}</g>`; }).join('');
    const wins = this.items.filter(i => i.t === 'window').map(i => `<g transform="translate(${i.x} 0)"><rect class="gap" x="0" y="${-T - .5}" width="${i.w}" height="${T + 1}"/><path class="ow" d="M0 0V${-T}M${i.w} 0V${-T}M0 ${-T * .35}H${i.w}M0 ${-T * .7}H${i.w}"/></g>`).join('');
    const lab = (def.labels || []).map(([t, x, y, rot]) => `<text x="${x}" y="${y}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${t}</text>`).join('');
    this.box = o.dims ? [18, 19, 26, 22] : [0, 0, 0, 0]; // room for the measurements: cm and px at the left, cm and px below
    const f = v => -v;
    const hd = (a, b, z) => `<g class="dm"><path d="M${a} ${f(z)}H${b}M${a} ${f(z) - 5}v10M${b} ${f(z) - 5}v10"/><text x="${(a + b) / 2}" y="${f(z)}" dy="-.4em">${mm(b - a)}</text></g>`;
    const vd = (x, a, b) => `<g class="dm"><path d="M${x} ${f(a)}V${f(b)}M${x - 5} ${f(a)}h10M${x - 5} ${f(b)}h10"/><text transform="translate(${x} ${(f(a) + f(b)) / 2}) rotate(-90)" dy="-.4em">${mm(b - a)}</text></g>`;
    const M = o.feet ? v => { const i = Math.round(v / 2.54); return `${Math.floor(i / 12)} ft${i % 12 ? ` ${i % 12} in` : ''}`; } : mm;
    const own = q => (q.h || []).map(e => hd(...e)).join('') + (q.v || []).map(e => vd(...e)).join('');
    const dims = !o.dims ? '' : `<g class="dims"><g class="own">${own(def.dims || {})}</g><g class="bare">${own(def.bare || {})}</g><g class="dm"><path d="M0 ${T + 14}H${W}M0 ${T + 9}v10M${W} ${T + 9}v10"/><text x="${W / 2}" y="${T + 14}" dy="1.25em">${M(W)}</text></g>${vd(-T - 12, 0, H).replace(`>${mm(H)}<`, `>${M(H)}<`)}</g>` +
      `<g class="pdims"><g class="dm"><path d="M0 ${D + T + 14}H${W}M0 ${D + T + 9}v10M${W} ${D + T + 9}v10"/><text x="${W / 2}" y="${D + T + 14}" dy="1.25em">${M(W)}</text></g><g class="dm"><path d="M${-T - 12} 0V${D}M${-T - 17} 0h10M${-T - 17} ${D}h10"/><text transform="translate(${-T - 12} ${D / 2}) rotate(-90)" dy="-.4em">${M(D)}</text></g></g>`;
    el.innerHTML = `<svg class="rm" data-mode="${o.mode || 'col'}" role="img" aria-label="${o.label || def.type}" style="${Object.entries(def.vars).map(([k, v]) => `--${k}:${v}`).join(';')}"><clipPath id="${id}c"><rect data-in x="0" width="${W}"/></clipPath>${o.split ? `<clipPath id="${id}a"><rect data-sa x="0" y="${-H - 60}" height="${H + D + 120}" width="${W}"/></clipPath><clipPath id="${id}b"><rect data-sb x="0" y="${-H - 60}" height="${H + D + 120}" width="${W}"/></clipPath>` : ''}<g data-cam><g clip-path="url(#${id}c)"><g class="col"${o.split ? ` clip-path="url(#${id}a)"` : ''}>${layer()}</g>${o.noline ? '' : `<g class="ln"${o.split ? ` clip-path="url(#${id}b)"` : ''}>${layer()}</g>`}${eve}</g><path class="poche" data-ring fill-rule="evenodd"/><g data-open class="open">${door}${wins}${o.labels ? `<g class="labs">${lab}</g>` : ''}</g>${dims}</g></svg>`;
    this.svg = el.firstChild; const q = s => this.svg.querySelector(s), qa = s => [...this.svg.querySelectorAll(s)];
    this.n = { cam: q('[data-cam]'), inr: q('[data-in]'), ring: q('[data-ring]'), open: q('[data-open]'), fl: qa('[data-floor]'), wl: qa('[data-wall]'), sa: q('[data-sa]'), sb: q('[data-sb]'), dims: q('.dims'), pdims: q('.pdims'), its: qa('.it').map(g => ({ g, i: this.items.find(i => i.k === +g.dataset.k), tp: g.querySelector('.tp'), fr: g.querySelector('.fr') })) };
    this.fitBox(); this.ro = new ResizeObserver(() => this.fitBox()); this.ro.observe(el); this.set(o.a ?? 0); this.mode(o.mode || 'col', true);
  }
  extent() { const { W, H, D } = this.r, c = Math.cos(rad(ROOMVIEW)), s = Math.sin(rad(ROOMVIEW)); return { w: W + 2 * T, h: Math.max(D, H * s + D * c, this.o.dims ? H : 0) + 2 * T }; }
  fitBox() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; const { W, H, D } = this.r, e = this.extent();
    if (this.o.fit === 'cover') { // fills its frame, no walls cut at the sides
      const c = Math.cos(rad(ROOMVIEW)), s = Math.sin(rad(ROOMVIEW)), hh = H * s + D * c; let sc = Math.max(w / W, h / hh), vw = w / sc, vh = h / sc, cx = Math.min(W - vw / 2, Math.max(vw / 2, this.o.cx || W / 2));
      this.vb = [cx - vw / 2, -vh, vw, vh]; this.scale = sc;
    } else { const [lc, lp, bc, bp] = this.box, sc = Math.min((w - lp) / (e.w + lc), (h - bp) / (e.h + bc)), l = lc + lp / sc, bt = bc + bp / sc; this.scale = sc; this.vb = [-T - l - (w / sc - e.w - l) / 2, -(h / sc) / 2 + bt / 2, w / sc, h / sc]; }
    this.svg.setAttribute('viewBox', this.vb.map(v => v.toFixed(2)).join(' ')); this.svg.style.setProperty('--u', (1 / this.scale).toFixed(4)); this.set(this.a); this.o.onfit && this.o.onfit(this);
  }
  set(a) {
    this.a = a; const { W, H, D } = this.r, c = Math.cos(rad(a)), s = Math.sin(rad(a)), f = v => v.toFixed(3), z = v => Math.max(v, .0001), N = this.n;
    this.shift = this.o.fit === 'cover' ? -(D * Math.cos(rad(ROOMVIEW))) + 0 : (H * s - D * c) / 2; if (this.o.fit === 'cover') this.shift = -D * c + (a < ROOMVIEW ? (this.vb ? -(this.vb[3] - (H * s + D * c)) / 2 * Math.max(0, 1 - a / ROOMVIEW) : 0) : 0);
    let k = 1; if (this.o.fit !== 'cover') k = Math.min(1, (this.extent().h) / (H * s + D * c + 2 * T)); // stays inside its frame while it turns
    let mx = W / 2, my = 0; if (this.vb && this.o.dims) { const [vx, vy, vw, vh] = this.vb, e = this.extent(), q = this.q; k *= 1 + (Math.min(vw / e.w, vh / e.h) - 1) * q; mx += (vx + vw / 2 - mx) * q; my += (vy + vh / 2) * q; }
    N.cam.setAttribute('transform', `translate(${f(mx - W / 2 * k)} ${f(my + this.shift * k)}) scale(${f(k)})`);
    N.inr.setAttribute('y', f(-H * s)); N.inr.setAttribute('height', f(H * s + D * c));
    N.ring.setAttribute('d', `M${-T} ${f(-H * s - T)}h${W + 2 * T}v${f(H * s + D * c + 2 * T)}h${-W - 2 * T}zM.7 ${f(-H * s + .7)}h${W - 1.4}v${f(H * s + D * c - 1.4)}h${1.4 - W}z`);
    N.open.setAttribute('transform', `scale(1 ${f(z(c))})`); N.open.style.opacity = Math.max(0, 1 - s * 4); N.open.style.display = s > .25 ? 'none' : '';
    for (const g of N.fl) g.setAttribute('transform', `scale(1 ${f(z(c))})`);
    for (const g of N.wl) g.setAttribute('transform', `translate(0 ${f(-H * s)}) scale(1 ${f(z(s))})`);
    const fade = Math.min(1, Math.max(0, (c - .5) / .3)), cut = Math.max(0, 1 - s * 3); this.svg.style.setProperty('--po', fade.toFixed(3));
    for (const { i, tp, fr, g } of N.its) {
      const zt = i.z + (i.t === 'rug' || i.cut ? 0 : i.t === 'pendant' ? i.sh : TOPAT[i.t] || i.h);
      tp.setAttribute('transform', `translate(${i.x} ${f(i.y * c - zt * s)}) scale(1 ${f(z(c))})`); fr.setAttribute('transform', `translate(${i.x} ${f((i.y + i.d) * c - (i.z + i.h) * s)}) scale(1 ${f(z(s))})`);
      if (i.cut) { g.style.opacity = cut; g.style.display = cut ? '' : 'none'; } else if (i.t !== 'rug' && !FLAT.has(i.t)) { tp.style.opacity = fade; tp.style.display = fade ? '' : 'none'; }
      fr.style.display = s < .01 ? 'none' : '';
    }
    for (const e of this.svg.querySelectorAll('ellipse.cutt')) e.style.opacity = cut;
    if (N.dims) { N.dims.classList.toggle('see', a > 89.5 && this.q < .02); N.pdims.classList.toggle('see', a < .5 && this.q < .02); }
  }
  mode(m, now) { this.m = m; this.svg.dataset.mode = m; this.qt = m === 'line' ? 0 : 1; if (now) this.q = this.qt; this.set(this.a); }
  night(on) { this.evening = on; this.svg.classList.toggle('on', on); }
  to(a, ms = 1300, done) {
    cancelAnimationFrame(this.raf); if (reduced() || !ms || (Math.abs(a - this.a) < .5 && Math.abs(this.q - this.qt) < .01)) { this.q = this.qt; this.set(a); done && done(); return; }
    const from = this.a, q0 = this.q, t0 = performance.now(), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = now => { if (!this.svg.isConnected) return; const t = Math.min(1, (now - t0) / ms); this.q = q0 + (this.qt - q0) * ease(t); this.set(from + (a - from) * ease(t)); if (t < 1) this.raf = requestAnimationFrame(step); else done && done(); }; this.raf = requestAnimationFrame(step);
  }
  split(x) { this.sx = x; const { W } = this.r; this.n.sa.setAttribute('width', Math.max(0, x)); this.n.sb.setAttribute('x', x); this.n.sb.setAttribute('width', Math.max(0, W - x)); }
  scheme(v) { this.v = { ...this.r.vars, ...v }; for (const k in this.r.vars) this.svg.style.setProperty('--' + k, (v && v[k]) || (k === 'block' && v && v.wall && !('block' in v) ? v.wall : this.r.vars[k])); }
  pick(m) { this.svg.classList.toggle('pick', !!m); if (m) { const h = (this.v || this.r.vars)[m], c = [1, 3, 5].map(i => parseInt(h.length < 7 ? h[(i + 1) / 2] + h[(i + 1) / 2] : h.slice(i, i + 2), 16)); this.svg.classList.toggle('pale', c[0] * .3 + c[1] * .59 + c[2] * .11 > 190); } for (const e of this.svg.querySelectorAll('.ln .on')) e.classList.remove('on'); const no = '.thing,.t-art,.t-rug,.t-plant,.t-vase,.t-bowl,.t-laptop,.t-menu' + (m === 'linen' ? '' : ',.t-pinboard') + (m === 'wall' ? ',.it:not(.t-niche)' : ''); if (m) for (const e of this.svg.querySelectorAll('.ln .m-' + m)) if (!e.closest(no)) e.classList.add('on'); }
  px(x) { return (x - this.vb[0]) * this.scale; }
  py(y) { return (y + this.shift - this.vb[1]) * this.scale; }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
}
