# Tarangika Exim: 3D concept site for an import, export and wholesale trading house

A static, one-page site for a made-up trading company in Nellore that exports
rice, frozen seafood, spices, textiles and granite, and imports machinery and
parts. The port with its container ship and quay crane, the six product
scenes, the trade route globe, the cutaway container that fills from the load
calculator and the export crate are all drawn in real 3D by Three.js (no
images, videos or model files). "Tarangika", the figures, sea days, container
sizes, address and contact details are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Big Shoulders Display + Red Hat Text from Google Fonts).
- `assets/js/ui.js`: menu, shipment stage picker (moves on by itself until tapped), route chips, container load calculator, demo enquiry form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: T mark over waves.

## How it works
- Hero: the stage buttons set `data-stage` (1 to 4) on the 3D slot and send `viewchange`. Source runs trucks along the quay, Inspect opens a container under a scanner arch and shows a "Quality checked" badge, Load has the quay crane lift containers from the lane onto the ship one by one, Sail lifts the crane boom and the ship sails out (the CSS sky warms too).
- Routes: the chips set `data-route`; the globe turns to that route, the arc lights up and a dot runs along it. The dotted map is drawn from rough coastlines in code.
- Load calculator: the tabs set `data-box` (20, 40, hc, reefer) and the inputs set `data-fill` (0 to 100); the cutaway container fills with cartons to match.
- Enquiry: on a valid demo submit, `data-done="1"` makes the rubber stamp press "Enquiry received" onto the crate label.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
company name and logo, IEC, GST and export council numbers, real product
list, photos and certificates, real routes and sailing times, address and
map, and connect the enquiry form to email, a form service or WhatsApp.
