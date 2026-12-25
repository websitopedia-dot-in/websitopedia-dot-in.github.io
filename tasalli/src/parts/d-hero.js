/* ---------- the tube with your name on it ---------- */

function heroView(M, el) {
  const g = new Group(), arm = new Group(); g.add(arm);
  const T = tube(M, { cap: 'lav', fill: 0.56 }); T.g.rotation.z = -Math.PI / 2; T.g.position.x = -3.2; arm.add(T.g);
  const c = document.createElement('canvas'); c.width = 1536; c.height = 640; const x = c.getContext('2d'), map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const lab = new Mesh(wrapGeo(1.42, 4.98, 1.0), std('#ffffff', 0.62, 0, { map })); lab.renderOrder = 2; T.g.add(lab);
  let shown = null;
  const paint = (n) => {
    x.fillStyle = '#fffefb'; x.fillRect(0, 0, 1536, 640); x.fillStyle = CAP.lav; x.fillRect(0, 0, 1536, 74);
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '700 48px ' + FACE; x.fillText('तसल्ली  Tasalli', 44, 42); x.textAlign = 'right'; x.font = '600 38px ' + BODY; x.fillText('Purple cap, whole blood', 1190, 42);
    x.textAlign = 'left'; x.fillStyle = '#6a5a8c'; x.font = '500 40px ' + BODY; x.fillText('Name', 44, 142);
    x.strokeStyle = '#c9bde6'; x.lineWidth = 4; x.beginPath(); x.moveTo(44, 392); x.lineTo(1190, 392); x.stroke();
    let f = 210; do { f -= 6; x.font = `400 ${f}px ${HAND}`; } while (x.measureText(n).width > 1120 && f > 60); x.fillStyle = '#26348f'; x.fillText(n, 50, 290);
    x.fillStyle = '#6a5a8c'; x.font = '500 40px ' + BODY; x.fillText('Written in front of you at', 44, 462); x.fillStyle = '#241340'; x.font = '600 58px ' + BODY; x.fillText(el.dataset.time || '', 520, 462);
    x.fillStyle = '#6a5a8c'; x.font = '500 36px ' + BODY; x.fillText('Sample label', 44, 560);
    bars(x, 1250, 110, 240, 480, 11, true); map.needsUpdate = true;
  };
  let tilt = 0, vt = 0, slosh = 0, vs = 0, want = 0, drag = null, wide = 1;
  el.dataset.drag = '';
  el.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, w: want }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag) { want = clamp(drag.w - (e.clientX - drag.x) * 0.0032, -0.26, 0.06); document.dispatchEvent(new Event('viewchange')); } });
  ['pointerup', 'pointercancel'].forEach((k) => el.addEventListener(k, () => { drag = null; }));
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 5, 5], envI: 0.95, keyI: 1.9,
    fit(cam, a) {
      const t = Math.tan(MathUtils.degToRad(11)); wide = a; const nar = a < 1.7;
      // on a phone the round end runs off the left edge, so the name stays big
      const tall = a < 1.2, w = tall ? 5.1 : nar ? 5.5 : 7.6, h = nar ? 2.7 : 2.55, d = Math.max(w / 2 / (t * a), h / 2 / t); const cx = nar ? 0.72 : 0.12;
      cam.position.set(cx, 0.2 * d, d); cam.lookAt(cx, 0, 0);
    },
    update(t, dt, v, still) {
      const n = el.dataset.name || ''; const key = n + el.dataset.time; if (key !== shown) { shown = key; paint(n); }
      if (!drag && !still) want += (0 - want) * Math.min(1, dt * 1.4);
      const goal = (wide < 1.2 ? 0.4 : wide < 1.7 ? 0.14 : 0.07) + want + (still || drag ? 0 : Math.sin(t * 0.85) * 0.085);
      if (still) { tilt = goal; vt = 0; } else { const a = (goal - tilt) * 42 - vt * 10; vt += a * dt; tilt += vt * dt; vs += (-slosh * 60 - vs * 2.6 - a * 0.09) * dt; slosh = clamp(slosh + vs * dt, -0.35, 0.35); }
      arm.rotation.z = tilt; T.level(slosh * 0.6, 0);
      return !!drag || Math.abs(vt) > 0.002;
    },
  };
}
