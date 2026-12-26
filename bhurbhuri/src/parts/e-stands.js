/* ---------- a stand of crops: plants on top, their roots below ---------- */

const young = { value: 0 };
function makeStand(rows) {
  // rows: [species, x positions along the front, z positions down the right face]
  const g = new Group(), up = ease(0), grow = ease(0), size = ease(1, 2.5), R = rng(12); up.rate = 0.9; grow.rate = 0.62;
  const uUp = { value: 0 }, uGrow = { value: 0 }, uSize = { value: 1 }, mat = plantMat(uUp, uSize); g.visible = false;
  const base = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s); s.uniforms.uYoung = young; s.vertexShader = `uniform float uYoung;\n${s.vertexShader}`.replace('#include <color_vertex>', '#include <color_vertex>\n{ float lum = dot(vColor.rgb, vec3(0.4, 0.5, 0.1)); vColor.rgb = mix(vColor.rgb, vec3(0.20, 0.46, 0.10) * (0.35 + lum * 1.6), uYoung); }'); };
  mat.customProgramCacheKey = () => 'plantY';
  const T = new Threads(), plants = new Group(); g.add(plants);
  rows.forEach(([k, xs, zs, gz]) => {
    const S = SPECIES[k], C = B.crops[k], list = [], n = Math.floor((D - 0.12) / gz);
    xs.forEach((x) => { for (let j = 0; j <= n; j++) { const z = FZ - 0.05 - j * (D - 0.11) / n, px = x + (R() - 0.5) * 0.03, pz = z + (j ? (R() - 0.5) * 0.03 : 0); if (low && j > 4 && j % 2) continue; list.push({ p: [px, topY(px, pz) - 0.004, pz], r: [(R() - 0.5) * 0.08, R() * 6.283, (R() - 0.5) * 0.08], s: 0.9 + R() * 0.16 }); } });
    plants.add(inst(plantGeo(k), mat, list));
    const o = { ...S.root, deep: C.root[C.root.length - 1] }, Rr = rng(k.length * 31 + 5);
    xs.forEach((x) => rootSystem(T, 'front', x, o, Rr)); zs.forEach((z) => rootSystem(T, 'side', z, o, Rr));
  });
  const roots = T.done(threadMat(uGrow)); g.add(roots);
  return { g, up, grow, size, on(v) { up.to = v ? 1 : 0; grow.to = v || 0; up.rate = v ? 0.9 : 2.6; grow.rate = v ? 0.62 : 2.2; }, tick() { uUp.value = up.v; uGrow.value = grow.v; uSize.value = size.v; g.visible = up.v > 0.002 || grow.v > 0.002; } };
}
const spread = (gap, w) => { const n = Math.max(1, Math.round((w - 0.14) / gap)), out = []; for (let i = 0; i <= n; i++) out.push(-(w - 0.14) / 2 + i * (w - 0.14) / n); return out; };
const single = (k) => { const S = SPECIES[k]; return makeStand([[k, spread(S.gap[0], W), spread(Math.max(0.24, S.gap[0]), D).slice(1), S.gap[1]]]); };
// two rows of wheat, one row of the partner
function paired(k) {
  const xs = spread(0.195, W), a = [], b = []; xs.forEach((x, i) => (i % 3 === 1 ? b : a).push(x));
  return makeStand([['wheat', a, [-0.12, 0.42], SPECIES.wheat.gap[1]], [k, b, [0.15], SPECIES[k].gap[1]]]);
}
