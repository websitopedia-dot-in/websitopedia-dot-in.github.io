# Chelama Drinking Water: 3D concept site for a packaged water maker

A static, one-page site for a made-up packaged drinking water brand in
Chittoor. "Chelama" is Telugu for the small pit people dig in a dry river bed
to draw water. The look comes from the district: granite boulder hills, dry
sandy rivers, red soil, mango orchards, toddy palms and borewells in cracked
rock. Everything is drawn in real 3D by Three.js (no images, videos or model
files). Brand, prices, sizes, times, bore depth and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Baloo Tammudu 2 + Hind Guntur from Google Fonts; both also carry Telugu).
- `assets/js/ui.js`: menu, rain button (`SAY`), the drop's scroll (`data-p` on each `.step`), cleaning switches (`THRU`), jar checks (`LOOK`), jar calculator (`PLACES`, sample ₹40 a jar), demo form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-help, d-river, e-ground, f-clean, g-places, h-jar. Joined into `src/scene.js`.
- `favicon.svg`: hills, a hollow with water, one drop.

## How it works
- River: `data-rain="1"` brings clouds and rain; the river rises over the sand and the land turns green. It plays once by itself after about 7 seconds.
- Ground: scrolling sets `data-p` (0 to 1). One unit in the scene is five metres, so the depth shown is to scale.
- Cleaning: `data-off` lists the steps that are switched off; what they stop then falls through to the glass.
- Jar: `data-look` moves the camera (seal, batch, label); `data-pour` tips the jar once. The water stays level by a clipping plane.
- Places: `data-place` turns the table to a home, office, tiffin centre or function; each jar drawn is one jar of the order (up to 40).
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps, fewer stones and no shadows.

## Facts on the page
- District ground figures: Central Ground Water Board report on Chittoor (weathered layer about 13 m on average, nearly all cracks within 100 m, borewells 60 to 200 m).
- Testing intervals: FSSAI scheme of testing for packaged drinking water, from 1 January 2026. BIS (ISI) certification stopped being compulsory in October 2024. Check both again before a real launch.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live for a real
maker: real name and logo, FSSAI licence number, the plant's own steps, lab
reports, sizes, prices and delivery area, and connect the form to email, a
form service or WhatsApp.
