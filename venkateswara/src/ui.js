/*
 * Page behaviour: language switch, scroll animations, Darshan viewer,
 * temple explorer controls, stotra reader, audio player, daily section and
 * gallery. Works without WebGL; the 3D script is loaded only when the
 * browser supports it.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { T, LANGS, DAILY } from './i18n.js';
import { TEXTS } from './texts.js';
import { CONFIG } from './config.js';
import { state, hasGL, ringBell } from './state.js';

gsap.registerPlugin(ScrollTrigger);
const html = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const t = (k) => { const e = T[k]; if (!e) return k; return e[state.lang] ?? e.en; };
const tLang = (k) => { const e = T[k]; return e && e[state.lang] != null ? state.lang : 'en'; };

/* Devanagari to Telugu script (for short verses shown in Telugu mode). */
const NAS = { 'ङ': 'कखगघ', 'ञ': 'चछजझ', 'ण': 'टठडढ', 'न': 'तथदध', 'म': 'पफबभ' };
function devaToTe(s) {
  for (const [n, cls] of Object.entries(NAS)) s = s.replace(new RegExp(n + '्(?=[' + cls + '])', 'g'), 'ं');
  s = s.replace(/ॐ/g, 'ఓం');
  let o = '';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    o += c >= 0x0901 && c <= 0x094d && c !== 0x093c ? String.fromCodePoint(c + 0x300) : ch;
  }
  return o;
}
const scriptFor = (dev) => (state.lang === 'te' ? devaToTe(dev) : dev);
const scriptLang = () => (state.lang === 'te' ? 'te' : 'sa');

/* ------------------------------------------------------------ language */
function applyLang(code) {
  if (!LANGS.find((l) => l.code === code)) code = 'te';
  state.lang = code;
  html.lang = code === 'sa' ? 'sa' : code;
  try { localStorage.setItem('vk-lang', code); } catch (e) { /* private mode */ }
  for (const el of $$('[data-i18n]')) {
    const k = el.dataset.i18n;
    el.textContent = t(k);
    const l = tLang(k);
    if (l !== code) el.setAttribute('lang', l === 'sa' ? 'sa' : l); else el.removeAttribute('lang');
  }
  for (const el of $$('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) { const [a, k] = pair.split(':'); el.setAttribute(a, t(k)); }
  }
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === code));
  const cur = $('#langCurrent'); if (cur) cur.textContent = LANGS.find((l) => l.code === code).label;
  renderStotra(); renderDaily(); renderAudio(); renderGallery(); renderSpot(); if (newsReady) renderNews();
  state.listeners.forEach((fn) => fn(code));
  ScrollTrigger.refresh();
}
function initLang() {
  for (const b of $$('[data-lang]')) b.addEventListener('click', () => applyLang(b.dataset.lang));
  let code = new URLSearchParams(location.search).get('lang');
  if (!code) { try { code = localStorage.getItem('vk-lang'); } catch (e) { /* */ } }
  if (!code) { const n = (navigator.language || 'en').slice(0, 2); code = ['te', 'hi', 'sa'].includes(n) ? n : 'en'; }
  applyLang(code);
}

/* ------------------------------------------------------------ nav */
function initNav() {
  const nav = $('#siteNav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const links = $$('.nav-link[href^="#"]');
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach((s) => io.observe(s));
  const oc = $('#navMenu');
  links.forEach((a) => a.addEventListener('click', () => { const inst = window.bootstrap?.Offcanvas.getInstance(oc); inst?.hide(); }));
  $$('[data-bell]').forEach((b) => b.addEventListener('click', () => ringBell(1)));
  $('#toTop')?.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: state.reduce ? 'auto' : 'smooth' }); });
}

/* ------------------------------------------------------------ hero */
function initHero() {
  const hero = $('#home');
  ScrollTrigger.create({
    trigger: hero, start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: (s) => { state.heroProgress = s.progress; hero.style.setProperty('--p', s.progress.toFixed(3)); },
  });
  if (!state.reduce) {
    const tl = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: 0.6 } });
    tl.to('.hero-copy', { opacity: 0, y: -60, duration: 0.3 }, 0)
      .fromTo('.hero-reveal', { opacity: 0, scale: 0.82, y: 40 }, { opacity: 1, scale: 1, y: 0, duration: 0.3 }, 0.32)
      .to('.hero-reveal', { opacity: 0, scale: 1.08, duration: 0.18 }, 0.82)
      .to('.scroll-hint', { opacity: 0, duration: 0.1 }, 0);
    gsap.from('.hero-copy > *', { opacity: 0, y: 24, duration: 1.4, stagger: 0.18, ease: 'power2.out', delay: 0.6 });
  }
  $('#enterBtn').addEventListener('click', (e) => {
    e.preventDefault();
    const target = $('#darshan').getBoundingClientRect().top + scrollY;
    if (state.reduce) { scrollTo(0, target); $('#darshan').focus({ preventScroll: true }); return; }
    const o = { y: scrollY };
    gsap.to(o, { y: target, duration: 6, ease: 'power1.inOut', onUpdate: () => scrollTo(0, o.y), onComplete: () => $('#darshan').focus({ preventScroll: true }) });
    ringBell(0.8);
  });
}

/* ------------------------------------------------------------ darshan */
function initDarshan() {
  const slots = $$('[data-deity]');
  const show = (src) => {
    for (const s of slots) {
      s.classList.add('has-image');
      const img = new Image(); img.src = src; img.alt = CONFIG.darshanAlt; img.decoding = 'async';
      s.querySelector('.deity-img').replaceChildren(img);
    }
    $('#darshanFull').disabled = false;
    if (CONFIG.darshanArt) for (const n of $$('[data-art-note]')) n.hidden = false;
  };
  if (CONFIG.darshanImage) {
    const probe = new Image(); probe.onload = () => show(CONFIG.darshanImage); probe.src = CONFIG.darshanImage;
  }
  const modal = $('#darshanModal');
  $('#darshanFull').addEventListener('click', () => { window.bootstrap?.Modal.getOrCreateInstance(modal).show(); });
  modal.addEventListener('shown.bs.modal', () => { const el = $('.darshan-full-inner', modal); if (el.requestFullscreen && !state.coarse) el.requestFullscreen().catch(() => {}); });
  modal.addEventListener('hide.bs.modal', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
  // gentle CSS petals around the frame
  const box = $('.darshan-petals');
  if (box && !state.reduce) {
    const cols = ['#f28c1e', '#f6a623', '#d8344a', '#fff3df'];
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}%;animation-delay:${-Math.random() * 16}s;animation-duration:${12 + Math.random() * 10}s;--c:${cols[i % 4]};--s:${0.6 + Math.random() * 0.8}`;
      box.appendChild(p);
    }
  }
}

/* ------------------------------------------------------------ temple */
let currentSpot = 'vimana';
function renderSpot() {
  const k = 'spot.' + currentSpot;
  const h = $('#spotTitle'), p = $('#spotText');
  if (h) { h.textContent = t(k); p.textContent = t(k + '.d'); }
}
function initTemple() {
  let api = window.__vkTemple || null;
  html.addEventListener('vk:temple-ready', (e) => { api = e.detail; });
  for (const b of $$('[data-preset]')) b.addEventListener('click', () => {
    $$('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    api?.preset(b.dataset.preset);
  });
  const rot = $('#rotateBtn');
  rot.addEventListener('click', () => { const on = rot.getAttribute('aria-pressed') !== 'true'; rot.setAttribute('aria-pressed', String(on)); api?.rotate(on); });
  html.addEventListener('vk:temple-user', () => rot.setAttribute('aria-pressed', 'false'));
  $('#resetBtn').addEventListener('click', () => { rot.setAttribute('aria-pressed', 'false'); api?.reset(); });
  for (const b of $$('[data-spot]')) b.addEventListener('click', () => {
    currentSpot = b.dataset.spot;
    $$('[data-spot]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderSpot(); api?.fly(currentSpot);
  });
}

/* ------------------------------------------------------------ stotras */
const STOTRAS = [
  { id: 'supra', title: 'st.supra', data: 'suprabhatam', note: 'st.supra.note', ok: true, kind: 'verse' },
  { id: 'stotram', title: 'st.stotram', data: 'stotram', note: 'st.stotram.note', ok: true, kind: 'verse' },
  { id: 'ashtottaram', title: 'st.ashtottaram', data: 'ashtottaram', note: 'st.ashtottaram.note', ok: false, kind: 'name' },
  { id: 'sahasra', title: 'st.sahasra', slot: 'st.sahasra.slot' },
  { id: 'govinda', title: 'st.govinda', data: 'govinda', note: 'st.govinda.note', ok: false, kind: 'line' },
  { id: 'bhajans', title: 'st.bhajans', slot: 'st.bhajans.slot' },
];
let stCurrent = 'supra';
let shown = null;
let fontStep = 0;
function defaultShown() {
  return state.lang === 'te' ? { te: true, sa: false, iast: false, en: true }
    : state.lang === 'en' ? { te: false, sa: true, iast: true, en: true }
      : { te: false, sa: true, iast: false, en: true };
}
function renderStotra() {
  const tabs = $('#stTabs'), body = $('#stBody');
  if (!tabs) return;
  shown = shown && shown._lang === state.lang ? shown : Object.assign(defaultShown(), { _lang: state.lang });
  tabs.innerHTML = STOTRAS.map((s) => `<button type="button" class="st-tab" role="tab" id="tab-${s.id}" aria-controls="stBody" aria-selected="${s.id === stCurrent}" data-st="${s.id}" ${tLang(s.title) !== state.lang ? `lang="${tLang(s.title)}"` : ''}>${esc(t(s.title))}</button>`).join('');
  for (const b of $$('[data-st]', tabs)) b.addEventListener('click', () => { stCurrent = b.dataset.st; renderStotra(); });
  for (const c of $$('[data-show]')) { c.checked = !!shown[c.dataset.show]; }
  const s = STOTRAS.find((x) => x.id === stCurrent);
  body.setAttribute('aria-labelledby', 'tab-' + s.id);
  body.style.setProperty('--fs', String(1 + fontStep * 0.12));
  if (s.slot) {
    body.innerHTML = `<div class="st-slot"><svg aria-hidden="true" viewBox="0 0 64 64"><use href="#i-lamp"/></svg><p>${esc(t(s.slot))}</p></div>`;
    return;
  }
  const rows = TEXTS[s.data];
  const show = (k) => shown[k];
  const lbl = s.kind === 'name' ? t('st.name') : t('st.verse');
  const badge = s.ok ? `<span class="badge-ok">${esc(t('st.verified'))}</span>` : `<span class="badge-check">${esc(t('st.check'))}</span>`;
  let out = `<div class="st-head"><h3>${esc(t(s.title))}</h3>${badge}<p class="st-note">${esc(t(s.note))}</p></div>`;
  const cls = s.kind === 'verse' ? 'verses' : s.kind === 'name' ? 'names' : 'lines';
  out += `<ol class="${cls}">`;
  rows.forEach((v, i) => {
    out += `<li class="verse"><span class="vnum" aria-label="${esc(lbl)} ${i + 1}">${i + 1}</span><div class="vtext">`;
    if (show('sa')) out += `<p class="sa" lang="sa">${esc(v.sa).replace(/\n/g, '<br>')}</p>`;
    if (show('te')) out += `<p class="te" lang="te">${esc(v.te).replace(/\n/g, '<br>')}</p>`;
    if (show('iast')) out += `<p class="iast" lang="sa-Latn">${esc(v.iast).replace(/\n/g, '<br>')}</p>`;
    if (show('en') && v.en) out += `<p class="en" lang="en">${esc(v.en)}</p>`;
    out += '</div></li>';
  });
  out += '</ol>';
  body.innerHTML = out;
}
function initStotras() {
  for (const c of $$('[data-show]')) c.addEventListener('change', () => {
    shown[c.dataset.show] = c.checked;
    if (!['sa', 'te', 'iast', 'en'].some((k) => shown[k])) { shown.en = true; }
    renderStotra();
  });
  $('#fsDown').addEventListener('click', () => { fontStep = Math.max(-2, fontStep - 1); renderStotra(); });
  $('#fsUp').addEventListener('click', () => { fontStep = Math.min(4, fontStep + 1); renderStotra(); });
}

/* ------------------------------------------------------------ audio */
const audio = new Audio(); audio.preload = 'none';
let auIdx = -1;
const fmt = (s) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
function renderAudio() {
  const list = $('#auList'); if (!list) return;
  const any = CONFIG.audio.some((a) => a.src);
  $('#auEmpty').hidden = any;
  list.innerHTML = CONFIG.audio.map((a, i) => `<li><button type="button" class="au-track" data-au="${i}" ${a.src ? '' : 'disabled'} aria-current="${i === auIdx}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><use href="#${i === auIdx && !audio.paused ? 'i-pause' : 'i-play'}"/></svg>
    <span class="au-name">${esc(t(a.key))}</span><span class="au-state">${a.src ? '' : esc(t('st.noaudio'))}</span></button></li>`).join('');
  for (const b of $$('[data-au]', list)) b.addEventListener('click', () => playTrack(+b.dataset.au));
  const pb = $('#auPlay');
  pb.disabled = auIdx < 0;
  pb.setAttribute('aria-label', t(audio.paused ? 'au.play' : 'au.pause'));
  $('use', pb).setAttribute('href', audio.paused ? '#i-play' : '#i-pause');
  $('#auNow').textContent = auIdx >= 0 ? t(CONFIG.audio[auIdx].key) : t('au.title');
}
function playTrack(i) {
  const a = CONFIG.audio[i]; if (!a?.src) return;
  if (auIdx !== i) { auIdx = i; audio.src = a.src; }
  audio.paused ? audio.play().catch(() => {}) : audio.pause();
}
function initAudio() {
  $('#auPlay').addEventListener('click', () => { if (auIdx >= 0) playTrack(auIdx); });
  const seek = $('#auSeek');
  audio.addEventListener('timeupdate', () => { seek.value = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0; $('#auTime').textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`; });
  seek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (seek.value / 100) * audio.duration; });
  for (const ev of ['play', 'pause', 'ended']) audio.addEventListener(ev, renderAudio);
}

/* ------------------------------------------------------------ daily */
const dayIndex = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5); };
const pick = (arr, salt = 0) => arr[(dayIndex() + salt) % arr.length];
const todayKey = () => 'vk-chant-' + new Date().toISOString().slice(0, 10);
function renderDaily() {
  const el = $('#daily'); if (!el) return;
  const loc = { te: 'te-IN', hi: 'hi-IN', sa: 'hi-IN', en: 'en-IN' }[state.lang];
  $('#dDate').textContent = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const m = pick(DAILY.messages);
  const mEl = $('#dMessage'); mEl.textContent = m[state.lang] || m.en; mEl.lang = m[state.lang] ? html.lang : 'en';
  const g = pick(TEXTS.govinda.filter((l) => !l.sa.startsWith('गोविन्दा हरि')), 3);
  const n = $('#dNama'); n.textContent = state.lang === 'te' ? g.te : g.sa; n.lang = scriptLang();
  $('#dNamaLat').textContent = g.iast;
  const pr = pick(DAILY.prayers, 1);
  const p = $('#dPrayer'); p.innerHTML = esc(scriptFor(pr.sa)).replace(/\n/g, '<br>'); p.lang = scriptLang();
  $('#dPrayerEn').textContent = pr.en;
  const q = pick(DAILY.quotes, 2);
  const qe = $('#dQuote'); qe.textContent = scriptFor(q.sa); qe.lang = scriptLang();
  $('#dQuoteEn').textContent = q.en;
  const mon = new Date().getMonth() + 1;
  const now = DAILY.festivals.filter((f) => f.m.includes(mon));
  let list = now;
  if (!list.length) { for (let k = 1; k <= 12 && !list.length; k++) list = DAILY.festivals.filter((f) => f.m.includes(((mon - 1 + k) % 12) + 1)); }
  $('#dFest').innerHTML = list.map((f) => `<li ${tLang(f.key) !== state.lang ? 'lang="en"' : ''}>${esc(t(f.key))}</li>`).join('');
  let c = 0; try { c = +localStorage.getItem(todayKey()) || 0; } catch (e) { /* */ }
  $('#dCount').textContent = c.toLocaleString(loc);
}
function initDaily() {
  $('#dChant').addEventListener('click', (e) => {
    let c = 0; try { c = (+localStorage.getItem(todayKey()) || 0) + 1; localStorage.setItem(todayKey(), c); } catch (err) { c = (+$('#dCount').dataset.c || 0) + 1; $('#dCount').dataset.c = c; }
    const loc = { te: 'te-IN', hi: 'hi-IN', sa: 'hi-IN', en: 'en-IN' }[state.lang];
    $('#dCount').textContent = c.toLocaleString(loc);
    if (!state.reduce) gsap.fromTo(e.currentTarget, { scale: 0.94 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,0.4)' });
    if (c % 108 === 0) ringBell(1);
  });
}

/* ------------------------------------------------------------ gallery */
let gFilter = 'all';
const artNote = (g) => (g.art ? t('g.artcap') : g.ai ? t('img.ai') : '');
function renderGallery() {
  const grid = $('#gGrid'); if (!grid) return;
  for (const b of $$('[data-gf]')) b.setAttribute('aria-pressed', String(b.dataset.gf === gFilter));
  grid.innerHTML = CONFIG.gallery.map((g, i) => {
    if (gFilter !== 'all' && g.cat !== gFilter) return '';
    const cap = t(g.key);
    const isV = g.type === 'video';
    if (!g.src) {
      return `<figure class="g-tile g-empty ${isV ? 'g-video' : ''}"><div class="g-ph"><svg aria-hidden="true" viewBox="0 0 64 64"><use href="#${isV ? 'i-video' : 'i-frame'}"/></svg><span>${esc(t(isV ? 'g.vslot' : 'g.slot'))}</span></div><figcaption>${esc(cap)}</figcaption></figure>`;
    }
    return `<figure class="g-tile ${isV ? 'g-video' : ''}"><button type="button" class="g-open" data-g="${i}" aria-label="${esc(cap)}">
      <img src="${esc(g.poster || g.thumb || g.src)}" alt="${esc(cap)}" loading="lazy" decoding="async"></button>
      <figcaption>${esc(cap)}${artNote(g) ? `<small>${esc(artNote(g))}</small>` : ''}</figcaption></figure>`;
  }).join('');
  for (const b of $$('[data-g]', grid)) b.addEventListener('click', () => openLightbox(+b.dataset.g));
}
function openLightbox(i) {
  const g = CONFIG.gallery[i]; const m = $('#lightbox'); const body = $('.lb-body', m);
  body.innerHTML = g.type === 'video' ? `<video src="${esc(g.src)}" controls playsinline ${g.poster ? `poster="${esc(g.poster)}"` : ''}></video>` : `<img src="${esc(g.src)}" alt="${esc(t(g.key))}">`;
  $('.lb-cap', m).textContent = t(g.key) + (artNote(g) ? ' · ' + artNote(g) : '');
  window.bootstrap?.Modal.getOrCreateInstance(m).show();
}
function initGallery() {
  for (const b of $$('[data-gf]')) b.addEventListener('click', () => { gFilter = b.dataset.gf; renderGallery(); });
  $('#lightbox').addEventListener('hidden.bs.modal', () => { $('#lightbox .lb-body').innerHTML = ''; });
}

/* ------------------------------------------------------------ seva photos */
function initSeva() {
  for (const card of $$('[data-seva]')) {
    const src = CONFIG.sevaPhotos[card.dataset.seva];
    if (src) {
      const ph = $('.seva-ph', card);
      ph.innerHTML = `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">${CONFIG.sevaArt ? `<span class="art-tag" data-i18n="img.aitag">${esc(t('img.aitag'))}</span>` : ''}`;
      ph.classList.add('has-image');
    }
  }
  for (const a of $$('[data-official]')) { a.href = CONFIG.officialUrl; }
}

/* ------------------------------------------------------------ news */
// assets/data/tirumala-news.json is written twice a day by tools/fetch-news.mjs
// (a scheduled GitHub workflow). Everything from it is shown as text, and
// links are used only when they point back to news.tirumala.org.
const NEWS_SITE = 'https://news.tirumala.org/';
let news = null;
let newsReady = false;
const okLink = (u) => typeof u === 'string' && u.startsWith(NEWS_SITE);
function newsDate(iso, withTime) {
  const d = new Date(withTime ? iso : iso + 'T12:00:00+05:30');
  if (isNaN(d)) return '';
  const lang = { te: 'te-IN', hi: 'hi-IN', sa: 'hi-IN' }[state.lang] || 'en-IN';
  const o = withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' } : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' };
  return d.toLocaleString(lang, o) + (withTime ? ' IST' : '');
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function renderNews() {
  const top = $('#newsTop'), list = $('#newsList'); if (!top || !list) return;
  if (!news) {
    const p = el('p', 'news-error', t('n.error')); top.replaceChildren(p);
    list.replaceChildren(); $('#newsChecked').textContent = ''; return;
  }
  const [first, ...rest] = news.items;
  const head = el('p', 'news-meta');
  head.append(el('span', 'news-badge', t('n.latest')), el('time', null, newsDate(first.date)));
  head.lastChild.dateTime = first.date;
  const h = el('h3', 'news-title'); h.lang = 'en';
  const a = el('a', null, first.title); a.href = first.link; a.target = '_blank'; a.rel = 'noopener'; h.append(a);
  const ul = el('ul', 'news-lines'); ul.lang = 'en';
  for (const l of (first.lines || []).slice(0, 10)) ul.append(el('li', null, l));
  const more = el('a', 'news-read'); more.href = first.link; more.target = '_blank'; more.rel = 'noopener';
  more.append(el('span', null, t('n.read')), el('span', null, ' ↗')); more.lastChild.setAttribute('aria-hidden', 'true');
  top.replaceChildren(head, h, ul, more);
  list.replaceChildren(...rest.slice(0, 7).map((it) => {
    const li = el('li'); const tm = el('time', null, newsDate(it.date)); tm.dateTime = it.date;
    const x = el('a', null, it.title); x.href = it.link; x.target = '_blank'; x.rel = 'noopener'; x.lang = 'en';
    li.append(tm, x); return li;
  }));
  $('#newsChecked').textContent = news.fetchedAt ? `${t('n.checked')} ${newsDate(news.fetchedAt, true)}` : '';
}
async function initNews() {
  if (!$('#news')) return;
  try {
    const r = await fetch('assets/data/tirumala-news.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    const items = (d.items || []).filter((it) => it && okLink(it.link) && typeof it.title === 'string');
    news = items.length ? { fetchedAt: d.fetchedAt, items } : null;
  } catch { news = null; }
  newsReady = true;
  renderNews();
}

/* ------------------------------------------------------------ section images */
function initSectionImages() {
  const imgs = CONFIG.sectionImages || {};
  for (const f of $$('[data-secimg]')) {
    const src = imgs[f.dataset.secimg]; if (!src) continue;
    const img = new Image(); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    f.prepend(img); f.hidden = false;
  }
}
function heroPhoto() {
  const el = $('[data-hero-photo]'); const src = CONFIG.sectionImages?.heroFallback;
  if (el && src && !el.getAttribute('src')) el.src = src;
}

/* ------------------------------------------------------------ reveals */
function initReveals() {
  if (state.reduce) return;
  for (const el of $$('.reveal')) {
    gsap.from(el, { opacity: 0, y: 36, duration: 1.1, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  }
  for (const grp of $$('[data-stagger]')) {
    gsap.from(grp.children, { opacity: 0, y: 30, duration: 0.9, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: grp, start: 'top 85%', once: true } });
  }
  const tl = $('.timeline');
  if (tl) gsap.fromTo(tl, { '--line': 0 }, { '--line': 1, ease: 'none', scrollTrigger: { trigger: tl, start: 'top 70%', end: 'bottom 60%', scrub: true } });
  for (const m of $$('.mandala-bg')) gsap.to(m, { rotate: 40, ease: 'none', scrollTrigger: { trigger: m.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
}

/* ------------------------------------------------------------ start */
export function start() {
  if (state.reduce) html.classList.add('reduce');
  initNav(); initHero(); initDarshan(); initTemple(); initStotras(); initAudio(); initDaily(); initGallery(); initSeva(); initSectionImages(); initNews();
  initLang();
  initReveals();
  if (hasGL()) {
    import('./scene.js').then((m) => m.start()).catch(() => { html.classList.add('no-gl'); heroPhoto(); });
  } else {
    html.classList.add('no-gl'); heroPhoto();
  }
  html.classList.add('ui-ready');
}
