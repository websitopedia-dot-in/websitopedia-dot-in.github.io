# Ratjaga: 3D concept site for an all-night burger shop

A static, one-page site for a made-up burger shop that never shuts. "Ratjaga"
(रतजगा) is Hindi for staying up all night. The page is stacked like a burger:
a bun for the menu bar, onion pink, a crisp crust edge, lettuce, the sky at the
hour you pick, melting cheese, and the bottom bun. Everything is drawn in real
3D by Three.js (no images, videos or model files) and every sound is made in the
browser. Brand, menu, prices, hours, promises, address and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back links to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Rammetto One, Gajraj One for Hindi, Mukta, from Google Fonts). The crust, lettuce and cheese edges are SVG tiles in the `--e-…` variables.
- `assets/js/ui.js`: sound, the kadhai grades (`GRADE`), parts and prices (`PART`, `BUN`), house burgers (`HOUSE`, bottom layer first), the eight clock plates (`EIGHT`), sky colours (`SKY`) and the bag. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-burger (every layer), d-hero, e-fry, f-build, g-clock, z-build. Joined into `src/scene.js`.

## How it works
- Hero: `data-press` squashes the burger, `data-crunch` counts presses and throws crumbs.
- Kadhai: `data-state` (idle, in, out) and `data-cook` (0 raw, 1 golden, 2 burnt).
- Stack: `data-items` lists layers from the bottom, such as `heel,sauce:mayo,crisp,cheese,crown`. A new part needs a case in `layer()` in c-burger.js.
- Clock: `data-min` (0 to 1439) turns the tray. The plates are in `HOURS` in g-clock.js and must match `EIGHT` in ui.js. The page opens on the time in Delhi.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps, no shadows and coarser patties.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real shop uses it
Real name and logo, FSSAI licence number, menu and prices, opening hours, veg and
non-veg marks checked item by item, the separate-kadhai, bun and oil promises
confirmed, and the order button linked to the shop's own WhatsApp number.
