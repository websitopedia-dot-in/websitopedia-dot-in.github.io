# Masalika Spices: 3D concept site

A static, one-page site for a made-up spice grinding and processing company
(turmeric, chilli, coriander and cumin powders, garam masala, whole spices and
blended masalas). The masala dabba, whole spices, bowls, jar, pouches, box,
jute sack, roasting kadhai, pulveriser and stone mortar are all drawn in real
3D by Three.js (no images, videos or model files). "Masalika Spices", its
figures, products, prices, claims and contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles.
- `assets/js/ui.js`: menu and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scene.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion
turns off idle spin, drifting spices, roasting, grinding, pounding and
parallax. Low-power phones get fewer particles and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
