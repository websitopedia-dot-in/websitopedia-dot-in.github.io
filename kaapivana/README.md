# Kaapivana Coffee Works: 3D concept site for a coffee curing and roasting works

A static, one-page site for a made-up coffee company that cures, roasts,
grinds, blends and packs coffee. The drum roaster, the coffee plant, the curing
yard, the roasting bean, the grinder, the packing line, the bean grades in a
sieve, the blend jar with a tumbler and dabara, the six products and the
cupping table are all drawn in real 3D by Three.js (no images, videos or model
files). "Kaapivana", the figures, prices, address and contact details are
placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (DM Serif Display + Work Sans from Google Fonts).
- `assets/js/ui.js`: menu, roast picker (moves on by itself every 4.8 s until tapped), bean grade chips, blend lab sliders and presets, demo enquiry form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes.
- `favicon.svg`: coffee bean mark.

## How it works
- Hero: the roast buttons set `data-roast` (green, light, medium, dark) on the 3D slot and send `viewchange`. The beans in the cooling tray and the drum window change colour and shine, the screen shows the roast and temperature (sample values), and the chimney smoke grows.
- Grades: the chips set `data-grade` (aa, a, b, pb, c); the beans in the sieve change size, peaberry beans turn round, grade C has broken beans.
- Blend lab: the two sliders set `data-a`, `data-r`, `data-c` (Arabica, Robusta, chicory %). The jar layers fill to match and the coffee in the tumbler gets darker with more Robusta and chicory. "Ask for this blend" puts the mix in the enquiry message.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the turning, smoke and steam. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
company name and logo, products and prices, figures, address and map, social
links, and connect the enquiry form to email, a form service or WhatsApp.
