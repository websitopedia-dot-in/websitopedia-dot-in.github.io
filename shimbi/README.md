# Shimbi Beans & Peas: 3D concept site

A static, one-page site for a made-up farm company that grows green peas,
French beans, lobia, urad, kabuli chana and kulthi ("growing of pulses and
other leguminous crops, not used as oilseeds"). The layered glass jar, pea and
bean pods, climbing vine on a bamboo net, seed sorter, crop-turn field wheel,
bowls and sacks are all drawn in real 3D by Three.js (no images, videos or
model files). "Shimbi Beans & Peas", its figures, crops, prices, claims and
contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles.
- `assets/js/ui.js`: menu and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scene.
- `favicon.svg`: pea pod icon.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion
turns off idle spin, the orbiting beans, the growing vine and sprouts, the
sorter belt and parallax. Low-power phones get fewer seeds and ~30 fps. In the
hero, the jar lid lifts as you scroll (and every few seconds on its own) and
beans spiral out of the jar. Each crop card can be dragged to turn it.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
