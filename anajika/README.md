# Anajika Millets & Maize: 3D concept site

A static, one-page site for a made-up farm company that grows maize, jowar,
bajra, ragi, foxtail millet and barley ("growing of other cereals"). The maize
cobs with opening husks, millet heads, maize plants, clay bowls, seed bed,
maize sheller, jute sacks and steel grain bin are all drawn in real 3D by
Three.js (no images, videos or model files). "Anajika Millets & Maize", its
figures, crops, prices, claims and contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles.
- `assets/js/ui.js`: menu and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scene.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion
turns off idle spin, drifting grains, swaying plants, the growing seedlings,
the sheller and the bin fan, and parallax. Low-power phones get fewer
particles and ~30 fps. In the hero, the maize husk opens as you scroll.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
