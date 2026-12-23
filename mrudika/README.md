# Mrudika Estates: 3D concept site for a plots and lease-space real estate company

A static, one-page site for a made-up real estate company near Vijayawada that
sells plots in a gated layout and leases out its own warehouse, showroom and
office spaces. The layout by the canal with its homes, lease block and park,
the twelve plots on a 40 ft road, the warehouse, showroom and office floor for
lease and the survey peg with its flag are all drawn in real 3D by Three.js
(no images, videos or model files). "Mrudika", the plots, sizes, rates,
prices, rents, approvals, distances, address and contact details are
placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Zilla Slab + Karla from Google Fonts).
- `assets/js/ui.js`: menu, layout mode picker (moves on by itself every 5.2 s until tapped), plot picker and facing filter, lease tabs, cost estimate, demo site visit form. Plot sizes are in `SIZES`, sold plots in `SOLD`, rates in `RATE`, spaces in `SPACES`. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: a plot with corner stones and a flag.

## How it works
- Hero: the mode buttons set `data-mode` (plots, homes, lease, park) on the hero and its 3D slot and send `viewchange`. A pin moves to that part of the layout. Plots makes the open plots glow green and puts up survey flags; Homes raises houses on the back block; Lease lifts the road-front block, puts up To Let boards, rolls up the warehouse shutters and brings a lorry in; Park turns it to dusk with the street lights, clubhouse and office windows lit (the CSS sky changes too).
- Plots: the number buttons set `data-plot` (1 to 12); that plot lifts with an amber edge, facing arrows and a label. The chips set `data-face` (all, east, west, corner) and dim the plots that don't match. Plot sizes and sold plots in `src/parts/c-body.js` (`PLOTS`, `SOLD`) must match `ui.js`.
- Lease: the tabs set `data-space` (warehouse, showroom, office); the old space shrinks away and the new one grows in. The forklift works in the warehouse, the shop lights come on, the office screens glow.
- Site visit: on a valid demo submit, `data-done="1"` makes the mallet drive the peg in three strikes, then the flag "See you at the site" goes up.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
company name and logo, layout approval and RERA numbers, real plot plan,
sizes, prices and sold plots, real lease spaces with rents and photos,
location map, and connect the site visit form to email, a form service or
WhatsApp.
