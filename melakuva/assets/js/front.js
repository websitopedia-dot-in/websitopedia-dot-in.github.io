// The front of the hospital through a day: Front(svg).set(hour) paints the sky, lights the windows and moves the people.
window.Front = (() => {
  const K = [ // hour, sky top, sky bottom, far hills, near houses, leaves, leaves 2, pavement, road, how dark
    [0, '#0d1236', '#272d6b', '#1b2157', '#141a47', '#16324a', '#1c3d55', '#3a3f6e', '#262a55', 1], [4.4, '#0d1236', '#272d6b', '#1b2157', '#141a47', '#16324a', '#1c3d55', '#3a3f6e', '#262a55', 1],
    [5.95, '#3f4197', '#f5ab90', '#6e6aa8', '#4f4f8f', '#35606a', '#427377', '#8f88ae', '#5f5d8a', .5], [6.8, '#7fc0ee', '#ffe0b0', '#9ec4c9', '#8fa9c4', '#3f8f5c', '#58a771', '#e9d9c9', '#a79db0', .08],
    [9, '#74c3f2', '#dcf2fb', '#a6d2b8', '#a9c0d8', '#3f9a5a', '#5cb474', '#f0e3d0', '#b3abb9', 0], [15.8, '#6fbdf0', '#e6f4f4', '#a6d2b8', '#a9c0d8', '#3f9a5a', '#5cb474', '#f0e3d0', '#b3abb9', 0],
    [17.2, '#6a92dd', '#ffd09a', '#a3a4b0', '#8f8bb4', '#4a8a55', '#6aa25f', '#e6c8b4', '#9a8fa8', .12], [18.05, '#4247a0', '#ff9a70', '#7a5f94', '#54508f', '#355f62', '#43736c', '#a98ba6', '#66608c', .5],
    [19.6, '#1c2258', '#7a4a86', '#33306e', '#232656', '#1c3d50', '#254b5b', '#4c4a7c', '#33345f', .88], [20.6, '#0d1236', '#272d6b', '#1b2157', '#141a47', '#16324a', '#1c3d55', '#3a3f6e', '#262a55', 1], [24, '#0d1236', '#272d6b', '#1b2157', '#141a47', '#16324a', '#1c3d55', '#3a3f6e', '#262a55', 1]];
  const V = ['--sky1', '--sky2', '--far', '--near', '--leaf', '--leaf2', '--pave', '--road'];
  const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const span = (s) => s.split(',').map((x) => x.split('-').map(Number));
  return (svg, host) => {
    const on = [...svg.querySelectorAll('[data-on]')].map((e) => [e, span(e.dataset.on), null]);
    const walk = [...svg.querySelectorAll('[data-walk]')].map((e) => ({ e, turn: e.firstElementChild, y: +e.dataset.y, gone: e.dataset.gone, hold: e.dataset.hold && span(e.dataset.hold)[0], w: e.dataset.walk.split(';').map((s) => s.split(',').map(Number)), x: null }));
    const sun = svg.querySelector('.sun'), moon = svg.querySelector('.moon'); let still, painted = null;
    const set = (h, moving) => {
      const t = ((h % 24) + 24) % 24; let i = K.findIndex((k) => k[0] > t); if (i < 1) i = K.length - 1; const a = K[i - 1], b = K[i], k = (t - a[0]) / (b[0] - a[0]);
      // the colours change in small steps while the hours run, so that slow phones keep up
      if (!moving || painted === null || Math.abs(t - painted) > .11) { painted = t; V.forEach((v, n) => host.style.setProperty(v, mix(a[n + 1], b[n + 1], k))); const dk = a[9] * (1 - k) + b[9] * k; host.style.setProperty('--dark', dk.toFixed(3)); host.classList.toggle('late', dk > .3); }
      const vb = svg.viewBox.baseVal, wide = vb.width > 1000, a0 = wide ? .41 : .04;
      const arc = (q) => `translate(${(vb.x + vb.width * (a0 + (.96 - a0) * q)).toFixed(1)}px,${(vb.y + vb.height * .6 - Math.sin(q * Math.PI) * vb.height * .5).toFixed(1)}px)`;
      const d = (t - 5.8) / 12.8, m = ((t - 18.2 + 24) % 24) / 12; sun.style.transform = arc(d); sun.style.opacity = d > -.02 && d < 1.02 ? 1 : 0; moon.style.transform = arc(m); moon.style.opacity = m < 1.02 ? 1 : 0;
      for (const o of on) { const v = o[1].some(([p, q]) => t >= p && t < q); if (v !== o[2]) { o[2] = v; o[0].classList.toggle('on', v); } }
      for (const p of walk) {
        // before the first way: hidden; between two ways: standing where the last one ended, unless that was off the street
        let x = null, dir = 1, go = false; for (const [t0, t1, a0, a1] of p.w) { if (t >= t1) { x = a1; dir = Math.sign(a1 - a0); go = false; } else if (t >= t0) { const q = (t - t0) / (t1 - t0); x = a0 + (a1 - a0) * q; dir = Math.sign(a1 - a0); go = true; break; } else break; }
        const off = x === null || (!go && (x < -40 || x > 1420)) || (!go && p.gone && !(p.hold && t >= p.hold[0] && t < p.hold[1])); p.e.style.display = off ? 'none' : ''; if (off) continue;
        p.e.style.transform = `translate(${x.toFixed(1)}px,${p.y}px)`; p.turn.style.transform = dir < 0 ? 'scaleX(-1)' : ''; p.e.classList.toggle('go', !!(go && moving));
      }
      clearTimeout(still); if (moving) still = setTimeout(() => walk.forEach((p) => p.e.classList.remove('go')), 160);
    };
    return { set };
  };
})();
