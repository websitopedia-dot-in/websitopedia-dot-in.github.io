/* ---------- the tear-off calendar: one leaf is one ordinary day ---------- */

const LEAVES = 200, LW = 2.15, LH = 2.7, THICK = 0.0026;
const HDAY = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'], EMON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function calendarView(M, el) {
  const group = new Group(), day0 = new Date(+el.dataset.now || Date.now()), dayAt = (i) => new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + i);
  const cv = document.createElement('canvas'); cv.width = 688; cv.height = 864; const face = new CanvasTexture(cv); face.colorSpace = SRGBColorSpace; face.anisotropy = 4;
  let drawn = -1;
  function draw(i) {
    if (i === drawn) return; drawn = i; const g = cv.getContext('2d'), d = dayAt(i), sun = d.getDay() === 0, ink = sun ? '#c03a1c' : '#1b1d4a';
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 688, 864); g.textAlign = 'center'; g.fillStyle = ink; g.fillRect(0, 0, 688, 118); g.fillStyle = '#fff'; g.font = `500 82px ${FACE}`; g.fillText(`${EMON[d.getMonth()]} ${d.getFullYear()}`, 344, 86);
    g.fillStyle = ink; g.font = `600 560px ${FACE}`; g.fillText(d.getDate(), 344, 606); g.font = `500 104px ${FACE}`; g.fillText(HDAY[d.getDay()], 344, 724);
    g.strokeStyle = 'rgba(27,29,74,0.25)'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(24, 756); g.lineTo(664, 756); g.stroke(); g.setLineDash([]); g.font = `500 44px ${BODY}`; g.fillStyle = '#5b5e8c'; g.fillText('9 PM to midnight', 344, 824);
    face.needsUpdate = true;
  }
  // backing card
  const back = tex(560, 860, (g, w, h) => {
    g.fillStyle = '#2b2f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6b73c'; g.fillRect(18, 18, w - 36, h - 36); g.fillStyle = '#2b2f86'; g.fillRect(26, 26, w - 52, h - 52);
    g.textAlign = 'center'; g.fillStyle = '#f6b73c'; g.font = `600 150px ${FACE}`; g.fillText('आरपार', w / 2, 148); g.fillStyle = '#dfe4ff'; g.font = `500 28px ${BODY}`; g.fillText('X-ray Lab, New Delhi', w / 2, 190);
  });
  const card = new Mesh(new BoxGeometry(2.75, 4.2, 0.05), [M.dark, M.dark, M.dark, M.dark, std('#ffffff', 0.6, 0, { map: back }), M.dark]); card.position.set(0, 0.38, -0.03); group.add(card);
  const edge = tex(16, 256, (g) => { for (let i = 0; i < 128; i++) { g.fillStyle = i % 2 ? '#d9d2bd' : '#fffaf0'; g.fillRect(0, i * 2, 16, 2); } });
  const eM = std('#ffffff', 0.9, 0, { map: edge }), pad = new Mesh(new BoxGeometry(LW, LH, 1), eM); group.add(pad);
  const PY = -0.27, bar = rbox(LW + 0.12, 0.2, 0.66, 0.05, M.gold, 0, PY + LH / 2 + 0.04, 0.28); group.add(bar); const nail = ball(0.07, M.steel, 0, 2.36, 0.05); group.add(nail);
  const paper = std('#ffffff', 0.85, 0, { map: face, side: DoubleSide });
  const cut = LH / 8, top = new Mesh(new PlaneGeometry(LW, LH - cut), paper), strip = new Mesh(new PlaneGeometry(LW, cut, 10, 1), paper.clone()), next = new Mesh(new PlaneGeometry(LW, LH), std('#fffaf0', 0.85));
  { const a = top.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, 0.125 + a.getY(i) * 0.875); const b = strip.geometry.attributes.uv; for (let i = 0; i < b.count; i++) b.setY(i, b.getY(i) * 0.125); }
  group.add(top, strip, next);
  // loose leaves, each with its own day number
  const atlas = tex(2048, 1280, (g) => { g.textAlign = 'center'; for (let i = 0; i < 32; i++) { const a = (i % 8) * 256, b = (i >> 3) * 320; g.fillStyle = '#fffdf6'; g.fillRect(a, b, 256, 320); g.fillStyle = '#1b1d4a'; g.fillRect(a, b, 256, 42); g.font = `600 200px ${FACE}`; g.fillText(i || 31, a + 128, b + 226); } });
  const leafG = new PlaneGeometry(LW, LH, 6, 6); { const a = leafG.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.pow(a.getX(i) / LW * 2, 2) * 0.07 + Math.pow((a.getY(i) / LH + 0.5), 2) * 0.12); leafG.computeVertexNormals(); }
  const cells = new Float32Array(LEAVES); for (let i = 0; i < LEAVES; i++) cells[i] = dayAt(i).getDate(); leafG.setAttribute('aCell', new InstancedBufferAttribute(cells, 1));
  const leafM = std('#ffffff', 0.85, 0, { map: atlas, side: DoubleSide });
  leafM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (vec2(mod(aCell, 8.), 3. - floor(aCell / 8.)) + clamp(uv, 0.01, 0.99)) / vec2(8., 4.);'); };
  const loose = new InstancedMesh(leafG, leafM, LEAVES); loose.frustumCulled = false; loose.count = 0; group.add(loose);
  const FLOOR = -2.72, R = rng(21), fall = Array.from({ length: LEAVES }, () => ({ x: (R() - 0.5), z: R(), yaw: R() * 6.28, n: Math.floor(R() * 2) + 1, s: (R() - 0.5) * 2, w: R() * 6.28 }));
  const wall = catcher(30, 14, 0.3); wall.position.z = -0.06; const floor = catcher(30, 8, 0.3); floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 3.9); group.add(wall, floor);
  shade(group); wall.castShadow = floor.castShadow = false; loose.castShadow = !low;
  let kind = '', clock = 99, spread = 2.4;
  const N = { hand: 0, chest: 10, back: 182 };
  function pose(n, now, still) {
    const gapT = n > 20 ? 0.016 : 0.13, dur = 1.5; let gone = 0; loose.count = n;
    for (let i = 0; i < n; i++) {
      const f = fall[i], u = still ? 1 : clamp((now - i * gapT) / dur, 0, 1); if (u > 0) gone++;
      const e = u * u * (1.6 - 0.6 * u), side = Math.sin(u * 5 + f.w) * (1 - u) * u * 1.3; const big = n > 20 ? 1 : 0.72;
      tmp.position.set(lerp(0, f.x * spread * 2 * big, u) + side, lerp(PY, FLOOR + 0.03 + i * 0.0035, e) + Math.sin(u * Math.PI) * 0.35, lerp((LEAVES - i) * THICK + 0.02, 0.9 + f.z * 2.1, Math.sqrt(u)));
      tmp.rotation.set(lerp(0, -Math.PI / 2 + (f.n % 2 ? 0 : 0) - Math.PI * 2 * (f.n - 1), smooth(0, 1, u)), Math.sin(u * 7 + f.w) * 0.7 * (1 - u) * smooth(0, 0.2, u), f.yaw * smooth(0.1, 1, u) * (1), 'XYZ'); tmp.scale.setScalar(lerp(1, 0.62, smooth(0, 0.8, u))); tmp.updateMatrix(); loose.setMatrixAt(i, tmp.matrix);
    }
    tmp.rotation.set(0, 0, 0, 'XYZ'); tmp.scale.setScalar(1); loose.instanceMatrix.needsUpdate = true; return gone;
  }
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-3.2, 4.4, 6], cast: 5.4, live: true, keyI: 2.3, envI: 0.7, hemi: 0.6,
    fit(cam, aspect) { cam.fov = 24; const tan = Math.tan(D(12)), d = Math.max(6.5 / 2 / tan, 4.6 / 2 / (tan * aspect)); spread = clamp(d * tan * aspect / 1.28 - 0.85, 0.5, 3.4); cam.position.set(0, -0.5 + d * 0.09, d + 0.4); cam.lookAt(0, -0.62, 0); clock = Math.min(clock, 98); },
    update(t, dt, v, still) {
      const k = el.dataset.tear || ''; if (k !== kind) { kind = k; clock = 0; }
      const n = N[kind] || 0, total = n * (n > 20 ? 0.016 : 0.13) + 1.8, run = clock < total; if (run) clock += dt;
      const gone = pose(n, clock, still); draw(gone);
      const h = (LEAVES - gone) * THICK; pad.scale.z = Math.max(0.01, h); pad.position.set(0, PY, h / 2); next.position.set(0, PY, h + 0.001); top.position.set(0, PY + cut / 2, h + 0.004);
      const u = kind === 'hand' ? (still ? 1 : clamp(clock / 1.6, 0, 1)) : 0, e = u * u;
      strip.position.set(Math.sin(u * 4) * 0.35, lerp(PY - LH / 2 + cut / 2, FLOOR + 0.03, e), h + 0.004 + Math.sqrt(u) * 1.5); strip.rotation.set(-Math.PI / 2 * smooth(0.2, 1, u) - u * (1 - u) * 5, u * (1 - u) * 2.5, 0.35 * u);
      return run && !still;
    },
  };
}
