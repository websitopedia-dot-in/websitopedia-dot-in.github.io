# Parat Bakers: 3D concept site for a neighbourhood bakery

A static, one-page site for a made-up bakery in South Delhi. "Parat" is Hindi
for a layer: the puff of a patty, the sponge and cream of a cake. The look comes
from a Delhi colony market: pista walls, a red painted signboard, a glass
counter under tube light, bougainvillea, a green and yellow auto, striped kerbs.
Everything is drawn in real 3D by Three.js (no images, videos or model files).
Brand, prices, times, address and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Modak, Palanquin and Bagel Fat One from Google Fonts; Modak and Palanquin also carry Hindi).
- `assets/js/ui.js`: menu, Delhi clock and batches (`BATCH`), folding (`RAW`, `BAKED`), box prices (`ITEMS`), cake prices (`FL`, `SZ`), order message. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-food, d-market, e-oven, f-fold, g-box, h-cake. Joined into `src/scene.js`.

## How it works
- Market: opens by day or after dark to match the time in Delhi; the button switches it. The bar below names the next batch.
- Oven: `data-batch` slides the tray in, shuts the door and brings out the next load with its time card.
- Fold: each fold in three triples the butter layers (1, 3, 9 ... 6,561). Baking shows how high that many layers rise. The heights are a drawing, not a lab test.
- Box: `data-items` holds 12 slots; `data-shut` closes the lid and ties the string.
- Cake: `data-cake` (JSON) rebuilds size, shape, flavour, piped name and candles; `cut` lifts out a slice.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real shop uses it
Real name and logo, FSSAI licence number, menu, prices, oven times, delivery
area, veg and egg marks checked item by item, and the order button linked to the
shop's own WhatsApp number.
