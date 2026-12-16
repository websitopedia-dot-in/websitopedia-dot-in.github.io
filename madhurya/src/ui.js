/*
 * Madhurya (sample brand): page behaviour. Works with or without 3D.
 * Product cards, product detail, cart, forms, map and the GSAP animations.
 * Data comes from assets/js/products.js (window.MADHURYA).
 *
 * Build: npx esbuild src/ui.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/ui.min.js
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ART, artURL } from './art.js';

const D = window.MADHURYA || { brand: {}, categories: [], products: [], reviews: [] };
const B = D.brand;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const catName = Object.fromEntries(D.categories.map((c) => [c.id, c.name]));
const byId = Object.fromEntries(D.products.map((p) => [p.id, p]));
const placeholderWA = !B.whatsapp || /^9?1?0+$/.test(B.whatsapp);
const html = document.documentElement;

/* ---------- fallback drawings in every 3D slot ---------- */
$$('[data-view]').forEach((el) => {
  if (!el.querySelector('.fb')) el.insertAdjacentHTML('afterbegin', `<div class="fb">${ART[el.dataset.view] || ''}</div>`);
});

/* ---------- brand details from the data file ---------- */
$$('[data-b]').forEach((el) => { const v = B[el.dataset.b]; if (v) el.textContent = v; });
$$('[data-social]').forEach((a) => { a.href = (B.social || {})[a.dataset.social] || '#'; });
$$('.wa-link').forEach((a) => {
  a.href = placeholderWA ? '#contact' : `https://wa.me/${B.whatsapp}?text=${encodeURIComponent('Hello, I have a question about your products.')}`;
  if (!placeholderWA) { a.target = '_blank'; a.rel = 'noopener'; }
});
const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

/* ---------- loading screen ---------- */
const loader = $('#loader');
const t0 = performance.now();
let loaded = false;
function done() {
  if (loaded) return;
  loaded = true;
  const wait = Math.max(0, 700 - (performance.now() - t0));
  setTimeout(() => { html.classList.add('loaded'); intro(); setTimeout(() => loader?.remove(), 900); }, reduced ? 0 : wait);
}
addEventListener('mz:ready', done);
addEventListener('mz:nogl', done);
if (window.MZ3D?.ready) done();
setTimeout(done, 3500);

/* ---------- navigation ---------- */
const nav = $('#nav'), menuBtn = $('.menu-btn'), menu = $('#menu');
menuBtn?.addEventListener('click', () => {
  const open = menuBtn.getAttribute('aria-expanded') !== 'true';
  menuBtn.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
});
menu?.addEventListener('click', (e) => {
  if (e.target.closest('a')) { menuBtn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); }
});
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 10);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- product cards ---------- */
const priceText = (p) => {
  const known = p.packs.filter((k) => typeof k.price === 'number');
  if (!known.length) return 'Price on request';
  return (known.length < p.packs.length || known.length > 1 ? 'From ' : '') + rupees(Math.min(...known.map((k) => k.price)));
};
const img = (p, cls = '') => {
  const src = (window.MZ_SNAPS || {})[p.model] || artURL(p.model);
  return `<img class="${cls}" data-snap="${p.model}" src="${src}" alt="${esc(p.name)}" width="360" height="360" loading="lazy" decoding="async">`;
};
function card(p) {
  return `<article class="pcard">
    <button class="pimg" type="button" data-open="${p.id}" aria-label="View ${esc(p.name)}">${img(p)}</button>
    <div class="pbody">
      <p class="pcat">${esc(catName[p.category])}</p>
      <h3><button type="button" data-open="${p.id}">${esc(p.name)}</button></h3>
      <p class="pdesc">${esc(p.desc)}</p>
      <div class="prow"><span class="price">${priceText(p)}</span>
        <button class="btn sm" type="button" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">Add to cart</button></div>
    </div></article>`;
}
const grid = $('#shop-grid'), chips = $('#chips');
let filter = 'all';
function renderGrid(animate) {
  if (!grid) return;
  const list = D.products.filter((p) => filter === 'all' || p.category === filter);
  grid.innerHTML = list.map(card).join('');
  $$('button', chips).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chip === filter)));
  const st = $('#shop-status'); if (st) st.textContent = `${list.length} products${filter === 'all' ? '' : ' in ' + catName[filter]}`;
  if (animate && !reduced) gsap.from(grid.children, { y: 24, opacity: 0, duration: 0.5, stagger: 0.04, ease: 'power2.out' });
}
if (chips) {
  chips.innerHTML = [['all', 'All products'], ...D.categories.map((c) => [c.id, c.name])]
    .map(([id, n]) => `<button type="button" data-chip="${id}" aria-pressed="false">${esc(n)}</button>`).join('');
  chips.addEventListener('click', (e) => { const b = e.target.closest('[data-chip]'); if (b) { filter = b.dataset.chip; renderGrid(true); } });
}
renderGrid(false);
$$('[data-row]').forEach((row) => {
  const list = D.products.filter((p) => p.tags.includes(row.dataset.row)).slice(0, Number(row.dataset.max || 6));
  row.innerHTML = list.map(card).join('');
});
$$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
  filter = b.dataset.cat; renderGrid(true);
  $('#shop')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}));

// Ask the 3D scene for product images, and swap them in as they arrive.
const keys = [...new Set(D.products.map((p) => p.model))];
window.MZ_SNAP_QUEUE = keys;
dispatchEvent(new CustomEvent('mz:snap-request', { detail: { keys } }));
addEventListener('mz:snap', (e) => {
  $$(`img[data-snap="${e.detail.key}"]`).forEach((i) => { i.src = e.detail.url; i.classList.add('snap'); });
});

/* festive string lights hang along the curve */
$$('.lights i').forEach((el, i, all) => {
  const x = (i + 0.5) / all.length, u = 2 * x - 1;
  el.style.left = `calc(${(x * 100).toFixed(2)}% - 5px)`;
  el.style.top = `${(60 * Math.sqrt(Math.max(0, 1 - u * u)) - 2).toFixed(1)}px`;
});

/* ---------- dialogs (product detail and cart) ---------- */
const others = () => $$('body > header, body > main, body > footer, body > .wa-float');
let openLayer = null, lastFocus = null;
function openLayerEl(el) {
  if (openLayer && openLayer !== el) closeLayer(true);
  lastFocus = document.activeElement;
  openLayer = el;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  others().forEach((o) => { o.inert = true; });
  document.body.classList.add('lock');
  ($('[data-autofocus]', el) || $('button', el))?.focus();
}
function closeLayer(quick) {
  const el = openLayer;
  if (!el) return;
  openLayer = null;
  el.classList.remove('show');
  if (el.id === 'pd') {
    dispatchEvent(new CustomEvent('mz:modal', { detail: { open: false } }));
    if (location.hash.startsWith('#product/')) history.replaceState(null, '', location.pathname + location.search);
  }
  setTimeout(() => { if (openLayer !== el) el.hidden = true; }, quick || reduced ? 0 : 300);
  others().forEach((o) => { o.inert = false; });
  document.body.classList.remove('lock');
  if (!quick) lastFocus?.focus?.();
}
document.addEventListener('keydown', (e) => {
  if (!openLayer) return;
  if (e.key === 'Escape') { e.preventDefault(); closeLayer(); return; }
  if (e.key === 'Tab') {
    const f = $$('a[href], button:not([disabled]), input, select, textarea', openLayer).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
$$('[data-close]').forEach((b) => b.addEventListener('click', () => closeLayer()));

/* ---------- product detail ---------- */
const pd = $('#pd');
let current = null, pack = 0, qty = 1;
function openProduct(id, push = true) {
  const p = byId[id];
  if (!p || !pd) return;
  current = p; pack = 0; qty = 1;
  $('#pd-cat').textContent = catName[p.category];
  $('#pd-name').textContent = p.name;
  $('#pd-desc').textContent = p.desc;
  $('#pd-ing').innerHTML = p.ingredients?.length ? `<ul>${p.ingredients.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<p class="muted">Ingredients to be added by the brand.</p>';
  $('#pd-packs').innerHTML = p.packs.map((k, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-pack="${i}">${esc(k.size)}</button>`).join('');
  $('#pd-fb').innerHTML = img(p, 'pd-img');
  updatePD();
  const rel = D.products.filter((x) => x.category === p.category && x.id !== p.id).concat(D.products.filter((x) => x.category !== p.category && x.tags.includes('bestseller'))).slice(0, 3);
  $('#pd-related').innerHTML = rel.map((r) => `<button type="button" class="rel" data-open="${r.id}">${img(r)}<span>${esc(r.name)}</span></button>`).join('');
  window.MZ_DETAIL_KEY = p.model;
  dispatchEvent(new CustomEvent('mz:detail', { detail: { key: p.model } }));
  if (openLayer !== pd) {
    openLayerEl(pd);
    dispatchEvent(new CustomEvent('mz:modal', { detail: { open: true } }));
  }
  $('.pd-scroll', pd).scrollTop = 0;
  if (push) history.replaceState(null, '', '#product/' + p.id);
}
function updatePD() {
  const k = current.packs[pack];
  $('#pd-price').textContent = typeof k.price === 'number' ? rupees(k.price) : 'Price on request';
  $('#pd-qty').textContent = qty;
  $$('[data-pack]', pd).forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.pack) === pack)));
}
pd?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pack]');
  if (b) { pack = Number(b.dataset.pack); updatePD(); }
  if (e.target.closest('[data-qty]')) { qty = Math.max(1, Math.min(99, qty + Number(e.target.closest('[data-qty]').dataset.qty))); updatePD(); }
  if (e.target.closest('#pd-add')) { addToCart(current.id, pack, qty); toast(`${current.name} (${current.packs[pack].size}) added to your cart`); }
  if (e.target.closest('#pd-buy')) { addToCart(current.id, pack, qty); closeLayer(true); openCart(); }
  if (e.target === pd) closeLayer();
});
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  if (o) { e.preventDefault(); openProduct(o.dataset.open); return; }
  const a = e.target.closest('[data-add]');
  if (a) { const p = byId[a.dataset.add]; addToCart(p.id, 0, 1); toast(`${p.name} (${p.packs[0].size}) added to your cart`); }
});
const fromHash = () => { const m = location.hash.match(/^#product\/([\w-]+)/); if (m && byId[m[1]]) openProduct(m[1], false); };
addEventListener('hashchange', fromHash);
fromHash();

/* ---------- cart ---------- */
const KEY = 'madhurya-cart';
let cart = [];
try { cart = JSON.parse(localStorage.getItem(KEY) || '[]').filter((i) => byId[i.id] && byId[i.id].packs[i.pack]); } catch (e) { cart = []; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* private mode */ } renderCart(); };
function addToCart(id, p, q) {
  const f = cart.find((i) => i.id === id && i.pack === p);
  if (f) f.qty = Math.min(99, f.qty + q); else cart.push({ id, pack: p, qty: q });
  save();
}
const cartEl = $('#cart');
function renderCart() {
  const n = cart.reduce((s, i) => s + i.qty, 0);
  $$('.cart-count').forEach((c) => { c.textContent = n; c.hidden = !n; });
  if (!cartEl) return;
  const list = $('#cart-items');
  if (!cart.length) {
    list.innerHTML = '<p class="muted empty">Your cart is empty. Add a few sweets or snacks to get started.</p>';
  } else {
    list.innerHTML = cart.map((i, idx) => {
      const p = byId[i.id], k = p.packs[i.pack];
      return `<div class="ci">${img(p)}<div><b>${esc(p.name)}</b><span>${esc(k.size)} · ${typeof k.price === 'number' ? rupees(k.price * i.qty) : 'Price on request'}</span>
        <div class="stepper" aria-label="Quantity of ${esc(p.name)}"><button type="button" data-ci="${idx}" data-d="-1" aria-label="One less">−</button><output>${i.qty}</output><button type="button" data-ci="${idx}" data-d="1" aria-label="One more">+</button></div></div>
        <button class="x" type="button" data-rm="${idx}" aria-label="Remove ${esc(p.name)}">×</button></div>`;
    }).join('');
  }
  const priced = cart.every((i) => typeof byId[i.id].packs[i.pack].price === 'number');
  const total = cart.reduce((s, i) => s + (byId[i.id].packs[i.pack].price || 0) * i.qty, 0);
  $('#cart-total').textContent = !cart.length ? '₹0' : priced ? rupees(total) : 'Price on request';
  $('#cart-note').textContent = cart.length && !priced ? 'Some prices are still to be set. We will confirm the total with you before you pay.' : '';
  $('#checkout').disabled = !cart.length;
}
cartEl?.addEventListener('click', (e) => {
  const s = e.target.closest('[data-ci]');
  if (s) { const i = cart[Number(s.dataset.ci)]; i.qty += Number(s.dataset.d); if (i.qty < 1) cart.splice(Number(s.dataset.ci), 1); save(); }
  const r = e.target.closest('[data-rm]');
  if (r) { cart.splice(Number(r.dataset.rm), 1); save(); }
  if (e.target === cartEl) closeLayer();
});
function openCart() { renderCart(); openLayerEl(cartEl); }
$$('.cart-btn').forEach((b) => b.addEventListener('click', openCart));
function orderText() {
  const lines = cart.map((i) => { const p = byId[i.id]; return `- ${p.name}, ${p.packs[i.pack].size} x ${i.qty}`; });
  return `Hello ${B.name || ''}, I would like to order:\n${lines.join('\n')}`;
}
$('#checkout')?.addEventListener('click', async () => {
  const note = $('#cart-note');
  if (B.api) {
    try {
      const res = await post(B.api, { action: 'order', items: cart, name: $('#co-name').value, contact: $('#co-contact').value });
      if (res.ok) { cart = []; save(); note.textContent = 'Thank you. Your order request was sent, and we will call you to confirm.'; return; }
      note.textContent = res.error || 'Sorry, the order could not be sent. Please try WhatsApp or call us.';
    } catch (err) { note.textContent = 'Sorry, the order could not be sent. Please try WhatsApp or call us.'; }
    return;
  }
  if (placeholderWA) { note.textContent = 'Demo site: this button opens WhatsApp with your order once the shop adds its number.'; return; }
  window.open(`https://wa.me/${B.whatsapp}?text=${encodeURIComponent(orderText())}`, '_blank', 'noopener');
});
$('.co-fields') && ($('.co-fields').hidden = !B.api);
if (B.api && $('#checkout')) $('#checkout').textContent = 'Send order request';
renderCart();

let toastT;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- reviews ---------- */
const rv = $('#reviews');
if (rv) {
  rv.innerHTML = D.reviews.map((r) => `<figure class="review rv">
    <div class="stars" aria-label="${r.stars} out of 5 stars">${'★'.repeat(r.stars)}<span>${'★'.repeat(5 - r.stars)}</span></div>
    <blockquote>${esc(r.text)}</blockquote>
    <figcaption><b>${esc(r.name)}</b>, ${esc(r.place)} · ${esc(r.product)}</figcaption></figure>`).join('');
}

/* ---------- forms ---------- */
async function post(url, body) {
  const t = await fetch(url + '?action=token', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({}));
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': t.token || '' }, body: JSON.stringify(body) });
  return r.json();
}
const form = $('#enquiry');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#form-msg');
  if (form.website.value) return; // filled only by bots
  if (!form.checkValidity()) { msg.textContent = 'Please add your name, a phone number or email, and a message.'; form.reportValidity(); return; }
  const data = Object.fromEntries(new FormData(form));
  delete data.website;
  if (B.api) {
    msg.textContent = 'Sending…';
    try {
      const res = await post(B.api, { action: 'enquiry', ...data });
      msg.textContent = res.ok ? 'Thank you. We have your message and will reply soon.' : (res.error || 'Sorry, something went wrong. Please call or WhatsApp us.');
      if (res.ok) form.reset();
    } catch (err) { msg.textContent = 'Sorry, something went wrong. Please call or WhatsApp us.'; }
    return;
  }
  msg.textContent = 'Thank you. This is a demo form, so nothing was sent. It can be connected to the PHP backend when the site goes live.';
  form.reset();
});

/* ---------- map, loaded only on request ---------- */
$('#map-load')?.addEventListener('click', () => {
  const box = $('#map');
  if (!B.mapEmbed) { box.querySelector('p').textContent = 'Add the store\'s Google Maps embed link in assets/js/products.js to show the map here.'; return; }
  box.innerHTML = `<iframe title="Map to our store" src="${esc(B.mapEmbed)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
});

/* ---------- soft fade when leaving for another page ---------- */
$$('a[data-fade]').forEach((a) => a.addEventListener('click', (e) => {
  if (reduced || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); html.classList.add('leaving');
  setTimeout(() => { location.href = a.href; }, 280);
}));
addEventListener('pageshow', () => html.classList.remove('leaving'));

/* ---------- animations ---------- */
function splitWords(el) {
  if (el.dataset.split) return $$('.wi', el);
  el.dataset.split = '1';
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.append(w); return; }
          const o = document.createElement('span'); o.className = 'w';
          const i = document.createElement('span'); i.className = 'wi'; i.textContent = w;
          o.append(i); frag.append(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
  return $$('.wi', el);
}
function intro() {
  if (reduced) return;
  const h = $('.hero h1');
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from('.hero .eyebrow', { y: 16, opacity: 0, duration: 0.6 })
    .from(splitWords(h), { yPercent: 110, duration: 0.9, stagger: 0.07 }, '-=0.3')
    .from('.hero .lead, .hero .cta', { y: 20, opacity: 0, duration: 0.7, stagger: 0.12 }, '-=0.5');
}
if (!reduced) {
  gsap.registerPlugin(ScrollTrigger);
  $$('h2.split').forEach((h) => {
    gsap.from(splitWords(h), { yPercent: 110, duration: 0.9, stagger: 0.05, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
  });
  const batch = (sel, y = 36) => {
    const els = $$(sel);
    if (!els.length) return;
    gsap.set(els, { y, opacity: 0 });
    ScrollTrigger.batch(els, { start: 'top 92%', once: true, onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out', overwrite: true }) });
  };
  batch('.cat'); batch('.why-card'); batch('.rv'); batch('.coll'); batch('.sig-copy > *', 20);
  gsap.to('.lights', { yPercent: -30, ease: 'none', scrollTrigger: { trigger: '.festive', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.to('.arch-ring', { rotate: 40, ease: 'none', scrollTrigger: { trigger: '.heritage', start: 'top bottom', end: 'bottom top', scrub: true } });
  addEventListener('load', () => ScrollTrigger.refresh());
}

/* ---------- signature sweets selector text ---------- */
const sig = $('#sig-list');
sig?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sig]');
  if (!b) return;
  $$('[data-sig]', sig).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $$('.sig-panel').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.sig; });
  const fb = $('[data-view="signature"] .fb');
  if (fb) fb.innerHTML = ART[b.dataset.sig] || '';
});
