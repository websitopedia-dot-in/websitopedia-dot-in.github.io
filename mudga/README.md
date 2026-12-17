# Mudga Pulses: 3D concept site

A static, one-page site for a made-up company that grows pulses (toor, chana,
moong, masoor, rajma and green peas). The pulse field, pea vines on bamboo
stakes, bowls, jar, sack, pods, winnowing basket, splitting seed and the root
cut-away with nitrogen-fixing nodules are all drawn in real 3D by Three.js
(no images, videos or model files). "Mudga Pulses", its figures, products,
prices and contact details are placeholders.

Live copy: https://websitopedia.in/mudga/

## Files
- `index.html`: the page (has a back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles.
- `assets/js/ui.js`: menu and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scene.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion
turns off wind, idle spin, the pod and seed animations and parallax. Low-power
phones get fewer plants and particles and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
