# Sukhavasa Hotel & Banquets: 3D concept site for a hotel and hospitality business

A static, one-page site for a made-up lakeside hotel. The hotel by the lake
(which goes from day to sunset to night), the guest rooms, the dining table,
the banquet hall, the spa, pool, car and gym, and the reception bell are all
drawn in real 3D by Three.js (no images, videos or model files).
"Sukhavasa", its prices, timings, capacities, address and contact details are
placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Gloock + Albert Sans from Google Fonts).
- `assets/js/ui.js`: menu, day/sunset/night buttons, room tabs and details, hall seating buttons, booking bar, price summary, demo booking form (all work without 3D). Room prices are in `ROOMS`.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes.
- `favicon.svg`: arch mark.

## How it works
- Hero: the buttons set `data-time` (0 day, 1 sunset, 2 night) on the hero and its 3D slot and send `timechange`. The sky is CSS; in 3D the light, the lake, the windows, lamps, string lights, pool and signs change. It moves on by itself every 6.5 s until someone taps a button.
- Rooms: the tabs set `data-room` (deluxe, premier, suite) and send `roomchange`. Each piece of furniture has a place (or none) per room type in `items`, and moves, pops in or folds away.
- Events: the buttons set `data-layout` (banquet, theatre, classroom, cocktail) and send `layoutchange`. 96 instanced chairs hop to their new places; round, long and tall tables grow or shrink.
- Booking: the bar at the top copies its values into the form. The summary is nights x rooms x rate (rooms = guests / room capacity). Sending the demo form adds 1 to `data-ring` on the bell slot and sends `bookcheck`: the bell rings and the key card rises. Nothing is sent anywhere.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the boat, the flicker and the turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: put in the
real rooms, rates, photos if wanted, and connect the booking form to a booking
engine, a form service or WhatsApp.
