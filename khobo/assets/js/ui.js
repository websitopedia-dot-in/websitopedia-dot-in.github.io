/* Khobo: what is chosen, the words and the sums. Nothing is sent anywhere. */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], K = window.KHOBO, doc = document.documentElement;
const st = { lang: 'en', crop: 'wheat', sown: 'summer', kg: 1, guard: 'nilgai', wind: 45, load: '100' };
const KIND = { wheat: 0, bajra: 1, yellow: 2 }, NAME = { wheat: ['wheat', 'ઘઉં'], bajra: ['bajra', 'બાજરી'], yellow: ['yellow bajra', 'પીળી બાજરી'] };
// district averages, kg a hectare, and seed for a hectare (sources in README.md)
const YIELD = { wheat: 4015, bajra: 1993, yellow: 1993 }, SOWN = { wheat: [4015, 120, 0], monsoon: [1437, 4, 1], summer: [2695, 4, 1] }, ACRE = 2.471;
const gu = n => String(n).replace(/\d/g, d => '૦૧૨૩૪૫૬૭૮૯'[d]), num = n => Math.round(n).toLocaleString('en-IN');
const two = (en, g) => `<span lang="en">${en}</span><span lang="gu">${g}</span>`;
const say = (id, en, g) => { const e = $('#say-' + id), h = two(en, g); if (e.innerHTML !== h) e.innerHTML = h; };

function words() {
  const n = num(K.n), c = NAME[st.crop];
  say('lion', `Rub the lion. All ${n} grains find their way back.`, `હાથ ફેરવો. બધા ${gu(n)} દાણા પાછા ગોઠવાઈ જશે.`);
  say('ears', ...{ wheat: ['Wheat: sown in November, cut in March.', 'ઘઉં: નવેમ્બરમાં વાવણી, માર્ચમાં કાપણી.'], bajra: ['Bajra: sown three times a year here, in June, October and February.', 'બાજરી: અહીં વર્ષમાં ત્રણ વાર વવાય, જૂન, ઑક્ટોબર અને ફેબ્રુઆરીમાં.'], yellow: ['Sawaj Shakti, a yellow bajra from Junagadh’s farm university. The name means lion’s strength.', 'સાવજ શક્તિ, જૂનાગઢ કૃષિ યુનિવર્સિટીની પીળી બાજરી. નામમાં જ સાવજ છે.'] }[st.crop]);
  const [y, s] = SOWN[st.sown], got = y / s * st.kg, g = st.kg / s * ACRE * 40, land = g < 10 ? g.toFixed(1) : Math.round(g); // 40 guntha to the acre
  say('sow', `${st.kg} kg of seed covers ${land} guntha and gives about ${num(got)} kg.`, `${gu(st.kg)} કિલો બિયારણ ${gu(land)} ગુંઠામાં વવાય અને આશરે ${gu(num(got))} કિલો પાક આપે.`);
  $('#o-kg').innerHTML = two(`${st.kg} kg`, `${gu(st.kg)} કિલો`);
  say('guard', ...{ nilgai: ['Nilgai: a green field is dinner.', 'રોઝડું: લીલું ખેતર એટલે વાળુ.'], lionwalk: ['Lion: most farmers asked in a Gir survey said lions keep crop raiders down.', 'સાવજ: ગીરના સર્વેમાં મોટા ભાગના ખેડૂતોએ કહ્યું કે સાવજને લીધે ભેલાણ ઘટે છે.'] }[st.guard]);
  const w = st.wind; say('wind', ...(w < 25 ? ['No wind: the chaff drops back into the grain.', 'પવન નથી: ફોતરાં દાણામાં જ પાછાં પડે છે.'] : w > 65 ? ['Too strong: good grain blows away too.', 'બહુ જોર: સારા દાણા પણ ઊડી જાય છે.'] : ['A steady breeze: clean grain here, chaff over there.', 'એકધારી લહેરખી: ચોખ્ખા દાણા અહીં, ફોતરાં દૂર.']));
  const k = +st.load, t = k * 50, acres = t / YIELD[st.crop] * ACRE, a = acres < 1 ? acres.toFixed(1) : Math.round(acres), amt = t < 1000 ? [`${t} kg`, `${gu(t)} કિલો`] : [`${t / 1000} tonnes`, `${gu(t / 1000)} ટન`];
  say('load', `${k} sacks of ${c[0]} on one ${k === 10 ? 'chhakdo' : 'truck'}, from about ${a} acre${+a === 1 || +a < 1 ? '' : 's'}.`, `${k === 10 ? 'એક છકડામાં' : 'એક ટ્રકમાં'} ${c[1]}ના ${gu(k)} કોથળા, આશરે ${gu(a)} એકરનો પાક.`);
  const m = [`Hello Khobo, please quote for ${k} sacks (${amt[0]}) of ${c[0]}. Deliver to:`, `નમસ્તે ખોબો, ${c[1]}ના ${gu(k)} કોથળા (${amt[1]})નો ભાવ જણાવશો. પહોંચાડવાનું સ્થળ:`];
  $('#msg').innerHTML = two(...m); $('#msg').dataset.t = st.lang === 'gu' ? m[1] : st.lang === 'en' ? m[0] : m.join('\n'); $('#copy').innerHTML = two('Copy this order', 'આ ઑર્ડર કૉપિ કરો');
  $$('[data-key]').forEach(g => $$2(g).forEach(b => b.setAttribute('aria-pressed', g.dataset.key === 'wind' ? (b.dataset.v === '0' ? w < 25 : b.dataset.v === '100' ? w > 65 : w >= 25 && w <= 65) : String(st[g.dataset.key]) === b.dataset.v)));
  for (const r of $$('input[type=range]')) { r.value = r.id === 'r-kg' ? st.kg : st.wind; r.style.setProperty('--f', (r.value - r.min) / (r.max - r.min) * 100 + '%'); } $('#r-kg').setAttribute('aria-valuetext', `${st.kg} kg, harvest about ${num(got)} kg`);
}
const $$2 = g => [...g.querySelectorAll('button')];

/* pictures that depend on a choice */
const pic = {
  ears: async () => { const c = st.crop, S = await K.load(c === 'wheat' ? 'wheat' : 'bajra'); if (c === st.crop) K.show('ears', S, c === 'yellow' ? 2 : -1); },
  sow: async () => { const [y, s, c] = SOWN[st.sown], n = num(y / s * st.kg); await document.fonts.load('400 120px "Kumar One"', '0123૦૧૨').catch(() => 0); K.show('sow', K.number(st.lang === 'gu' ? gu(n) : n, c), -1, 420); },
  guard: async () => { const g = st.guard, S = await K.load(g); if (g === st.guard) K.show('guard', S, -1, 700); },
  wind: () => K.winnow(st.wind / 100, KIND[st.crop]),
  load: async () => { const l = st.load, S = await K.load({ 10: 'chhakdo', 100: 'truck100', 200: 'truck200' }[l]); if (l === st.load) K.show('load', S, KIND[st.crop], 500); },
  hands: async () => K.show('hands', await K.load('hands'))
};
const NEEDS = { crop: ['ears', 'wind', 'load'], sown: ['sow'], kg: ['sow'], guard: ['guard'], wind: ['wind'], load: ['load'] };
let q = {}; const redraw = k => { clearTimeout(q[k]); q[k] = setTimeout(() => pic[k](), k === 'sow' ? 60 : 0); };
function set(key, v, el) { if (key === 'crop' && el.closest('#order') && st.crop === v) return; const y = el.getBoundingClientRect().top; st[key] = v; words(); const dy = el.getBoundingClientRect().top - y; if (Math.abs(dy) > 1) scrollBy({ top: dy, behavior: 'instant' }); NEEDS[key].forEach(redraw); see(el); }
function see(el) { // the picture must be on screen when a choice changes it
  const s = el.closest('.in')?.querySelector('.slot'); if (!s) return; const r = s.getBoundingClientRect(), top = $('#nav').offsetHeight, seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, top); if (seen < r.height * .85) scrollTo({ top: scrollY + r.top - top - 4 });
}
$$('[data-key]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(g.dataset.key, g.dataset.key === 'wind' ? +b.dataset.v : b.dataset.v, b); }));
$('#r-kg').addEventListener('input', e => set('kg', +e.target.value, e.target)); $('#r-wind').addEventListener('input', e => set('wind', +e.target.value, e.target));
$('#copy').addEventListener('click', async e => { const b = e.currentTarget, t = $('#msg').dataset.t; let ok = true; try { await navigator.clipboard.writeText(t); } catch { const r = document.createRange(); r.selectNodeContents($('#msg')); getSelection().removeAllRanges(); getSelection().addRange(r); ok = document.execCommand?.('copy'); } b.innerHTML = ok ? two('Copied. Paste it in WhatsApp', 'કૉપિ થયું. WhatsAppમાં મૂકો') : two('Selected. Press and hold to copy', 'પસંદ થયું. દબાવી રાખીને કૉપિ કરો'); setTimeout(words, 2600); });

function lang(l, first) {
  const keep = !first && $$('.band').find(b => b.getBoundingClientRect().bottom > innerHeight * .45), was = keep && keep.getBoundingClientRect().top; st.lang = l; doc.dataset.l = l; doc.lang = l === 'gu' ? 'gu' : 'en'; $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l)); words();
  if (keep) scrollTo({ top: scrollY + keep.getBoundingClientRect().top - Math.max(-60, Math.min(was, 0)), behavior: 'instant' }); if (!first) { try { localStorage.khobo = l; } catch {} K.measure(); redraw('sow'); }
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => lang(b.dataset.lang)));
let saved; try { saved = localStorage.khobo; } catch {} const asked = new URLSearchParams(location.search).get('l'); lang(['en', 'gu', 'both'].find(x => x === asked) || ['en', 'gu', 'both'].find(x => x === saved) || 'en', true);

const nav = $('#nav'), bands = $$('.band'); let cur; const tint = () => { const y = nav.getBoundingClientRect().top + nav.offsetHeight * .6, b = bands.find(b => b.getBoundingClientRect().bottom > y); if (b === cur) return; cur = b; const c = b ? getComputedStyle(b) : null; nav.style.setProperty('--now', c ? c.backgroundColor : '#14143a'); nav.style.setProperty('--ink', c ? c.color : '#e9e9fb'); if (c) $('meta[name=theme-color]').content = c.backgroundColor; }; addEventListener('scroll', tint, { passive: true }); tint();

K.start({ lion: 'lion' }).then(async () => { for (const k of ['ears', 'sow', 'guard', 'wind', 'load', 'hands']) await pic[k](); K.ready = true; for (const n of ['bajra', 'lionwalk', 'truck200', 'chhakdo']) await K.load(n).catch(() => 0); });
})();
