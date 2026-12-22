# Ojasa Fitness Club: 3D concept site for a gym

A static, one-page site for a made-up neighbourhood gym and class studio
(weight training, CrossFit and HIIT, indoor cycling, yoga, aerobics,
personal training and nutrition coaching). The squat rack and barbell with
bumper plates, the six program scenes, the gym floor plan, the member card on
its reader and the meal box are all drawn in real 3D by Three.js (no images,
videos or model files). "Ojasa", the figures, prices, class times, coaches,
address and contact details are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Anton + Barlow from Google Fonts).
- `assets/js/ui.js`: menu, load-the-bar picker (moves on by itself every 4.5 s until tapped), floor zones, class timetable (opens on today), plan picker, demo free trial form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: barbell and ring mark.

## How it works
- Hero: the load buttons set `data-load` (20, 60, 100, 140) on the 3D slot and send `viewchange`. Old plates slide off, the new ones slide on, the collars move and the LED counter on the rack shows the weight.
- Floor: the zone chips set `data-zone`; that zone lifts and its edge lights up.
- Plans: the plan buttons set `data-plan`; the member card flips and is reprinted in that plan's colours.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real gym
name and logo, programs, timetable, plan prices, coaches and photos, address
and map, social links, and connect the trial form to email, a form service or
WhatsApp.
