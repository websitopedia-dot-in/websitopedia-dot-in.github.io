# Kanak Natural Farming: 3D concept site

A static, one-page site for a made-up farmer producer company that grows wheat
with natural farming. The wheat field, sacks, bags, pots, seed tray, straw
bale, neem tree and stone mill are all drawn in real 3D by Three.js (no images,
videos or model files). "Kanak Natural Farming Producer Co.", its figures,
products, prices and contact details are placeholders.

## Files
- `index.html`: the page.
- `assets/css/site.css`: styles.
- `assets/js/ui.js`: menu and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scene.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion
turns off wind, idle spin and parallax. Low-power phones get fewer stalks and
particles and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
