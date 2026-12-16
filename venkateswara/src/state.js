// Shared state between the page script (ui.js) and the 3D script (scene.js).
const html = document.documentElement;
export const state = {
  heroProgress: 0, // 0..1, how far the visitor has scrolled through the hero
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  coarse: matchMedia('(pointer: coarse)').matches,
  low: (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ||
    (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 400),
  lang: 'en',
  listeners: new Set(),
};
export function onLang(fn) { state.listeners.add(fn); }
export function hasGL() {
  if (/[?&]nogl\b/.test(location.search)) return false; // for testing the fallback
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) { return false; }
}

/* A synthesised temple bell, made in the browser with the Web Audio API
   (no recording is used). Plays only after a click or tap. */
let actx = null;
export function ringBell(strength = 1) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const now = actx.currentTime;
    const out = actx.createGain();
    out.gain.value = 0.22 * strength;
    out.connect(actx.destination);
    const f = 523;
    const partials = [[0.5, 0.5, 4.5], [1, 1, 3.6], [1.183, 0.45, 2.6], [1.506, 0.35, 2.1],
      [2.0, 0.28, 1.6], [2.514, 0.16, 1.2], [2.662, 0.12, 1.0], [3.011, 0.08, 0.8]];
    for (const [r, a, d] of partials) {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.002);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(a, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d);
      o.connect(g); g.connect(out);
      o.start(now); o.stop(now + d + 0.05);
    }
  } catch (e) { /* audio not available */ }
  html.dispatchEvent(new CustomEvent('vk:bell'));
}
