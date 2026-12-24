# Nijama: 3D concept site for a surprise planner in Hyderabad

A static, one-page site for a made-up planner of birthday, anniversary and
proposal surprises. "Nijama?" (నిజమా?) is Telugu for "Really?". The look comes
from Hyderabad: lac-bangle pink with mirrors, bottle green, pearls and marigold.
Everything is drawn in real 3D by Three.js (no images, videos or model files).
Brand, prices, times, promises, address and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Rowdies, Reddit Sans; Baloo Tammudu 2, Baloo 2 and Noto Nastaliq Urdu for Telugu, Hindi and Urdu wishes).
- `assets/js/ui.js`: wishes (`WORDS`), the evening (`TRIP`), excuses (`EXC`), film captions (`CAP`), places (`PLACE`), prices and notice in days (`WHERE`, `EXTRA`). Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-people (LED wall, people), d-mall, e-city, f-gift, g-face, z-build. Joined into `src/scene.js`.

## How it works
- Mall: `data-wish` (JSON) sets the words; the screen changes lamp by lamp in a shader. A proposal swaps the family for a couple.
- City: `data-t` (0 to 1) drives the family's car and the planner's van. On narrow screens the camera follows the car.
- Gift box: `data-kind` closes the box and opens it on another set.
- Face: `data-s` (-3 to 8 seconds) blends the expressions in `MOOD`; `data-cam` moves the camera.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real planner uses it
Real name and logo, real prices and refund terms, written permission rules of
the malls they use, their own reels (with the families' consent), and the form
linked to their WhatsApp number.
