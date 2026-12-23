# Vidyankura Learning Centre: 3D concept site for a learning centre in Film Nagar, Hyderabad

A static, one-page site for a made-up learning centre that teaches Classes 6
to 10, Intermediate with EAMCET, JEE and NEET coaching, spoken English and
computer skills. The open pop-up book with its four subject pop-ups, the
classroom with its changing blackboard and the seedling that grows on a stack
of books are all drawn in real 3D by Three.js (no images, videos or model
files). "Vidyankura", the courses, timings, batch sizes, fees, discounts,
distances, address and contact details are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Rubik + Atkinson Hyperlegible + Kalam from Google Fonts). Ruled-notebook hero, sticky-note stats, chalkboard fee section.
- `assets/js/ui.js`: menu, pop-up book subjects (turn by themselves every 5.6 s until tapped), course tabs, fee estimate, demo class form. Course details are in `COURSES`. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes, joined from `src/parts/` (a-head, b-engine, c-body).
- `favicon.svg`: an open book with a sprout.

## How it works
- Hero: the subject buttons set `data-mode` (school, exams, english, computers) on the hero and its 3D slot and send `viewchange`. The current pop-up folds down, a page turns across the book, and the next pop-up folds up: a chalkboard card with an atom, beaker and number cubes; a mock test sheet with DNA, a stopwatch and test tubes; a "Speak up!" card with speech bubbles, letter blocks and a microphone; a browser card with a laptop showing Python, a waving robot and code tiles.
- Courses: the tabs set `data-course` (school, inter, english, computers). A duster wipes the blackboard and the new lesson appears, the wall poster changes, and the desks get notebooks, book stacks with calculators, headphones, or laptops. The wall clock shows the real time. Board and poster text are in `BOARDS` and `POSTERS` in `src/parts/c-body.js`.
- Demo class: on a valid demo submit, `data-done="1"` makes the watering can pour, the seed sprouts, the leaves open and a "See you in class!" card pops up.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
centre name and logo, real courses, timings, batch sizes and fees, teacher
profiles, results only with consent, photos of the centre, location map, and
connect the demo class form to email, a form service or WhatsApp.
