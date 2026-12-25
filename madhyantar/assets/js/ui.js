/* Madhyantar (sample): the letter board, the BP chair, the ECG button, the film,
   the seat plan and the ticket. Nothing is sent anywhere. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const changed = () => document.dispatchEvent(new Event('viewchange'));
  const press = (box, v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  const menuBtn = $('.menu-btn'), links = $('#links');
  menuBtn.addEventListener('click', () => { const o = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  /* ---------- Delhi time and opening hours ---------- */
  const OPEN = 420, SHUT = 1200, SUN = 720;
  function delhi() { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), g = (t) => +p.find((x) => x.type === t).value; return { m: g('hour') * 60 + g('minute'), d: new Date(Date.UTC(g('year'), g('month') - 1, g('day'))) }; }
  const shut = (d) => d.getUTCDay() === 0 ? SUN : SHUT;

  /* ---------- the board ---------- */
  const NEED = { blood: ['blood test', 6], ecg: ['ECG', 8], bp: ['BP check', 7], drop: ['dropping a sample', 2] };
  let picked = ['blood', 'bp']; const rm = $('#rm');
  const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  function board() {
    const keys = Object.keys(NEED).filter((k) => picked.includes(k)), min = keys.reduce((a, k) => a + NEED[k][1], 0), { m, d } = delhi(), open = m >= OPEN && m + min <= shut(d);
    $$('#h-pick button').forEach((b) => b.setAttribute('aria-pressed', String(picked.includes(b.dataset.v))));
    rm.dataset.pick = keys.join(','); rm.dataset.out = keys.length ? min + ' MIN IN ALL' : '';
    const o = $('#h-out'); o.textContent = '';
    if (!keys.length) o.append('Tap what your doctor has asked for.');
    else if (open) o.append('Walk in now and be out by ', el('b', '', clock(m + min)), '.');
    else o.append(`That is ${min} minutes. We are shut now. Come at `, el('b', '', '7:00 AM'), ' and leave by ', el('b', '', clock(OPEN + min)), '.');
    ticket(); changed();
  }
  $('#h-pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v; picked = picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v]; board(); });
  setInterval(board, 30000);

  /* ---------- the BP chair: [wrong, right, most it can add] ---------- */
  const BP = { bladder: ['A full bladder', 'Went to the toilet first', 33], arm: ['Arm hanging down', 'Arm resting on the table', 20], talk: ['On a phone call', 'Phone away, not talking', 19], legs: ['Legs crossed', 'Both feet on the floor', 15], back: ['Leaning off the backrest', 'Back supported', 5] };
  let bad = ['legs', 'talk']; const ch = $('#ch'), bl = $('#b-list');
  Object.keys(BP).forEach((k) => { const b = el('button', 'fix'); b.type = 'button'; b.dataset.k = k; b.append(el('i'), el('span'), el('b')); b.addEventListener('click', () => { bad = bad.includes(k) ? bad.filter((x) => x !== k) : [...bad, k]; chair(); }); bl.append(b); });
  function chair() {
    $$('.fix', bl).forEach((b) => { const x = BP[b.dataset.k], w = bad.includes(b.dataset.k); b.classList.toggle('bad', w); b.setAttribute('aria-pressed', String(!w)); $('span', b).textContent = x[w ? 0 : 1]; $('b', b).textContent = w ? `up to +${x[2]}` : ''; });
    const top = Math.max(0, ...bad.map((k) => BP[k][2])), v = 118 + top; ch.dataset.bad = bad.join(','); ch.dataset.val = v; $('#b-val').textContent = bad.length ? `Up to ${v}` : '118';
    $('#b-say').textContent = bad.length ? `instead of 118. ${bad.length > 1 ? bad.length + ' things' : 'One thing'} left to fix.` : 'The true reading. Now five quiet minutes like this, then we press start.'; changed();
  }
  $('#b-all').addEventListener('click', () => { bad = []; chair(); }); $('#b-mess').addEventListener('click', () => { bad = Object.keys(BP); chair(); });

  /* ---------- the ECG: hold still for six seconds ---------- */
  const ht = $('#ht'), hold = $('#e-hold'), bar = $('#e-bar'), SEC = 6000; let run = 0, t0 = 0, moves = 0, last = null, quiet = 0;
  const say = (s) => { $('#e-say').textContent = s; }, label = (s) => { $('#e-label').textContent = s; };
  say(matchMedia('(pointer: coarse)').matches ? 'Slide your thumb a little to see what fidgeting does.' : 'Move the mouse to see what fidgeting does. On the keyboard, hold the space bar and tap any other key.');
  function begin() {
    if (run) return; t0 = performance.now(); moves = 0; last = null; quiet = 0; ht.dataset.hold = '1'; hold.classList.add('on'); label('Keep still'); say('Printing.'); changed();
    run = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / SEC); bar.style.transform = `scaleX(${p})`; if (p >= 1) finish(true); }, 50);
  }
  function finish(full) {
    if (!run) return; clearInterval(run); run = 0; ht.dataset.hold = '0'; hold.classList.remove('on'); bar.style.transform = 'scaleX(0)'; label('Try it again'); changed();
    say(!full ? 'You let go early. A real one is over in a few seconds more.' : moves === 0 ? 'A clean strip. Every beat can be read. This one runs at 72 beats a minute.' : `You moved ${moves === 1 ? 'once' : moves === 2 ? 'twice' : moves + ' times'}. See the ragged part? At the centre we would simply print it again.`);
  }
  function fidget(k) { if (!run || performance.now() - t0 < 250) return; ht.dispatchEvent(new CustomEvent('fidget', { detail: k })); const n = performance.now(); if (n - quiet > 700) { moves++; quiet = n; say('You moved.'); } else quiet = n; }
  hold.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); hold.focus({ preventScroll: true }); try { hold.setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ } begin(); last = [e.clientX, e.clientY]; });
  hold.addEventListener('pointermove', (e) => { if (!run || !last) return; const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]); if (d > 4) { fidget(Math.min(0.6, d / 26)); last = [e.clientX, e.clientY]; } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => hold.addEventListener(n, () => finish(false))); hold.addEventListener('contextmenu', (e) => e.preventDefault());
  hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); begin(); } else if (e.key !== 'Tab') fidget(0.6); });
  hold.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') finish(false); }); hold.addEventListener('blur', () => finish(false));

  /* ---------- the film ---------- */
  const DAY = [
    ['8:20 AM', 'Sealed in front of you', 'Your name and a barcode go on the tube before you stand up. Check the spelling.'],
    ['8:25 AM', 'Into the cold box', 'It waits upright with the morning\'s other tubes, in an ice-packed box with a lid.'],
    ['11:00 AM', 'Off to the main lab', 'A rider collects the box twice a day, at 11 and at 5.'],
    ['12:10 PM', 'Scanned in', 'The barcode is read at the lab gate. You get a message that it has arrived.'],
    ['1:30 PM', 'The machine reads it', 'A drop goes through the analyser. Some tests, like vitamins, take until tomorrow.'],
    ['4:45 PM', 'A doctor checks and signs', 'If a number looks odd, the lab runs it again before anyone signs.'],
    ['6:00 PM', 'On your phone', 'A PDF on WhatsApp. Want it on paper? Pick it up from the counter.'],
  ];
  const fm = $('#fm'); let at = 0, seen = -1;
  function film(k, move = true) { at = Math.min(DAY.length - 1, Math.max(0, k)); if (move) fm.dataset.at = at; const i = Math.round(at); if (i !== seen) { seen = i; const [a, b, c] = DAY[i]; $('#f-time').textContent = a; $('#f-name').textContent = b; $('#f-what').textContent = c; $('#f-prev').disabled = i === 0; $('#f-next').disabled = i === DAY.length - 1; } changed(); }
  $('#f-prev').addEventListener('click', () => film(Math.round(at) - 1)); $('#f-next').addEventListener('click', () => film(Math.round(at) + 1));
  fm.addEventListener('wind', (e) => film(e.detail, false)); fm.addEventListener('wound', (e) => film(Math.round(e.detail)));

  /* ---------- the seat plan ---------- */
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HOURS = [420, 480, 540, 600, 660, 960, 1020, 1080], plan = $('#s-plan'), dayBox = $('#s-day'); let day = 1, slot = null, days = [];
  const busy = (d, m) => { const s = Math.sin((d.getUTCDate() * 37 + m) * 12.9898) * 43758.5453, r = s - Math.floor(s); return r < (m < 600 ? 0.42 : m < 720 ? 0.25 : 0.16); };
  const free = (d, i, m) => m + 10 <= shut(d) && !(i === 0 && m <= delhi().m + 5) && !busy(d, m);
  function makeDays() { const { d } = delhi(); days = [0, 1, 2, 3].map((i) => new Date(d.getTime() + i * 864e5)); days.forEach((x, i) => { const b = el('button', ''); b.type = 'button'; b.dataset.v = i; b.append(el('b', '', i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DN[x.getUTCDay()]), el('span', '', `${x.getUTCDate()} ${MN[x.getUTCMonth()]}`)); b.addEventListener('click', () => { day = i; first(); }); dayBox.append(b); }); }
  function first() { const all = HOURS.flatMap((h) => [0, 10, 20, 30, 40, 50].map((q) => h + q)); if (slot === null || !free(days[day], day, slot)) slot = all.filter((m) => m >= 480).concat(all).find((m) => free(days[day], day, m)) ?? null; seats(); }
  function seats() {
    press(dayBox, day); plan.textContent = ''; const d = days[day];
    HOURS.forEach((h, r) => { if (h >= shut(d)) return; const row = el('div', 'row' + (h === 960 ? ' gap' : '')); row.setAttribute('role', 'group'); row.setAttribute('aria-label', clock(h).replace(':00', '')); row.append(el('span', 'hr', clock(h).replace(':00', '')));
      [0, 10, 20, 30, 40, 50].forEach((q, c) => { const m = h + q, b = el('button', 'st', ':' + String(q).padStart(2, '0')); b.type = 'button'; b.disabled = !free(d, day, m); b.setAttribute('aria-label', clock(m) + (b.disabled ? ', taken' : '')); b.setAttribute('aria-pressed', String(m === slot)); b.addEventListener('click', () => { slot = m; $$('.st', plan).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); ticket(); }); row.append(b); }); plan.append(row); });
    if (!plan.querySelector('.st:not(:disabled)')) plan.append(el('p', 'none', 'No seats left today. Try tomorrow.')); ticket();
  }
  let fast = 8, note = '';
  function ticket() {
    if (!days.length) return; const d = days[day], keys = Object.keys(NEED).filter((k) => picked.includes(k)), blood = picked.includes('blood'), dn = `${DN[d.getUTCDay()]}, ${d.getUTCDate()} ${MN[d.getUTCMonth()]}`; $('#t-day').textContent = dn;
    $('#t-time').textContent = slot === null ? 'No seat yet' : clock(slot); const r = slot === null ? 0 : HOURS.findLastIndex((h) => h <= slot); $('#t-seat').textContent = slot === null ? '' : `Row ${'ABCDEFGH'[r]}, seat ${(slot - HOURS[r]) / 10 + 1}`;
    $('#t-for').textContent = keys.length ? 'For ' + list(keys.map((k) => NEED[k][0])) + '.' : 'Choose what you need at the top of the page.';
    const off = !blood; $$('#o-fast button').forEach((b) => { b.disabled = off; }); let eat = '';
    if (slot !== null && blood && fast) { const m = slot - fast * 60; eat = `Finish eating by ${clock(m)}${m < 0 ? ' the night before' : ''}. Plain water is fine.`; } else if (blood) eat = 'Eat as usual.'; if (picked.includes('bp')) eat += `${eat ? ' ' : ''}No tea, coffee or cigarette in the half hour before your BP.`; $('#t-eat').textContent = eat;
    const ex = []; if ($('#o-stairs').checked) ex.push('Please come up to me. I cannot manage the stairs.'); if ($('#o-woman').checked) ex.push('A woman to do it, please.'); $('#t-extra').textContent = ex.join(' ');
    const nm = $('#o-name').value.trim(); note = `Hello Madhyantar${nm ? ', this is ' + nm : ''}. ${slot === null ? 'I would like a seat' : `Please keep the ${clock(slot)} seat`} on ${dn}.${keys.length ? '\n' + $('#t-for').textContent : ''}${ex.length ? '\n' + ex.join(' ') : ''}`;
  }
  $('#o-fast').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; fast = +b.dataset.v; press($('#o-fast'), fast); ticket(); });
  ['#o-stairs', '#o-woman'].forEach((s) => $(s).addEventListener('change', ticket)); $('#o-name').addEventListener('input', ticket);
  $('#o-send').addEventListener('click', () => { $('#o-said').textContent = 'On the real site this opens WhatsApp with your ticket typed in. Nothing was sent.'; });
  $('#o-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(note); $('#o-said').textContent = 'Copied.'; } catch (e) { $('#o-said').textContent = note; } });

  makeDays(); board(); chair(); film(0); first();
})();
