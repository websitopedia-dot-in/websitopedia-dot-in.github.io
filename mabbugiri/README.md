# Mabbugiri Coffee Growers' Cluster: 3D concept site for hill coffee growers

A static, one-page site for a made-up, non-profit cluster of small coffee
growers in the Araku Valley. The page runs downhill with the coffee: the hill
above the clouds (1,100 m), the shade garden, one branch through the year, the
shared centre, one lot of sacks, joining, and the road down to the sea. All
scenes are drawn in real 3D by Three.js (no images, videos or model files).
"Mabbugiri" (Telugu: cloud hill), membership terms, quantities, heights,
address and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Anek Telugu from Google Fonts, for both English and Telugu).
- `assets/js/ui.js`: menu, sun slider and sky colours (`SKY`, `SAY`), garden layers (`LAYERS`), months (`YEAR`), shared centre steps, lot size, altitude line, demo form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-land (valley), d-coffee (garden, branch), e-centre (shared centre, lot). Joined into `src/scene.js`.
- `favicon.svg`: hills, sun and clouds.

## How it works
- Valley: the slider sets `data-hour` (5 to 18.5) and the sky colours. Light, sun, clouds, lamps and shadows follow (`DAY` in c-land.js). A hill train crosses the viaduct; yellow niger fields show when the clouds lift.
- Garden: buttons set `data-layer`; the other layers fade to dark green.
- Branch: months set `data-month`; flowers, fruit size and colour, rain and the basket follow (`YEAR` in d-coffee.js).
- Shared centre: steps set `data-step`; the camera moves to that station. On phones the scene stays in view while the steps scroll.
- Lot: the slider sets `data-growers`; each sack drawn is one grower (sample 120 kg each), and a pickup, small truck or lorry drives in.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-land.js src/parts/d-coffee.js src/parts/e-centre.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
association name and logo, office bearers, registration and membership rules,
real quantities and prices, photos used with consent, location map, and connect
the form to email, a form service or WhatsApp.
