# Nivasika Developers: 3D concept site for a building developer

A static, one-page site for a made-up residential and commercial developer
(apartments, gated villas, shops and offices). The apartment tower that rises
floor by floor with its tower crane, the three project models, the gated
layout plan, the furnished 2 BHK / 3 BHK / villa floor plans and the house
key are all drawn in real 3D by Three.js (no images, videos or model files).
"Nivasika", the projects, figures, prices, room sizes, specifications,
distances, address and contact details are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Syne + Archivo from Google Fonts).
- `assets/js/ui.js`: menu, build stage picker (moves on by itself every 4.8 s until tapped), layout parts, flat plan tabs, EMI calculator, demo site visit form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: house outline and N mark.

## How it works
- Hero: the stage buttons set `data-stage` (1 to 4) on the 3D slot and send `viewchange`. Foundation shows piling and the raft, Structure raises the concrete frame one floor at a time with the crane working, Finishing adds walls, windows, balconies and the roof, Handover plants the garden, takes the crane away and turns the lights on at dusk (the CSS sky changes too).
- Layout: the part chips set `data-zone`; that part lifts out of the plan with an amber edge. A car drives round the ring road.
- Homes: the tabs set `data-unit`; the old plan sinks and the new one rises, with room names and sizes on the floor.
- Site visit: on a valid demo submit, `data-done="1"` flips the key tag to "Welcome home".
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
company name and logo, RERA and plan approval numbers, real projects and
photos, floor plans, prices, specifications, location map, and connect the
site visit form to email, a form service or WhatsApp.
