# Teeravana Beach Resort: 3D concept site for a beach resort and hospitality business

A static, one-page site for a made-up beach resort near Chirala (Prakasam,
Andhra Pradesh). The resort diorama with its sea, cottages, pool, sunset deck
and bonfire, the cottage with the lifting roof, the banana leaf meal, the
handloom, the fishing boat, the beach games and the message in a bottle are
all drawn in real 3D by Three.js (no images, videos or model files).
"Teeravana", its rates, figures, timings, capacities, distances, address and
contact details are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Instrument Serif + Nunito Sans from Google Fonts).
- `assets/js/ui.js`: menu, resort zone picker (moves on by itself every 5.6 s until tapped), stay tabs and roof button, meal tabs, booking total, demo booking form. Rates are in `STAYS`. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: sun, thatched hut and waves.

## How it works
- Hero: the zone buttons set `data-zone` (beach, pool, dine, bonfire) on the hero and its 3D slot and send `viewchange`. A pin moves to that part of the resort and it lifts a little; the beach ball bounces, the pool ring drifts, the deck's string lights come on at sunset, and at the bonfire it turns night (fire, sparks, lit windows). The CSS sky changes to match.
- Stays: the tabs set `data-stay` (sea, family, suite); the cottage widens or narrows and its furniture pops in or out (bunk bed, sofa and swing for the family villa; four-poster, tub and private plunge pool for the suite). The roof button sets `data-roof` (1 lifted, 0 on).
- Food: the tabs set `data-meal` (andhra, seafood, tiffin) and the dishes on the banana leaf change.
- Booking: on a valid demo submit, `data-done="1"` makes the bottle drift ashore, the cork pop and the note "See you on the shore" open.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
resort name and logo, real cottages, rates, photos, menus and capacities,
address and map, and connect the booking form to a booking engine, a form
service or WhatsApp.
