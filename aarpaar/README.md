# Aarpaar: 3D concept site for an X-ray lab

A static, one-page site for a made-up X-ray lab. "Aarpaar" (आरपार) is Hindi for
straight through, from one side to the other, and also see-through. The page
starts with a clay gullak (money box) whose coins you count without breaking it.
Colours come from lime-washed blue walls, fired clay, the yellow X-ray envelope
and the black of the film. Everything is drawn in real 3D by Three.js (no
images, videos or model files). Brand, prices, hours, times, promises, address
and contacts are placeholders. No registration, licence, doctor or review is claimed.

## The X-rays are worked out, not painted
`src/parts/c-xray.js` adds up how far each ray travels inside each closed shape,
times how strongly that material stops X-rays. The film is white where the total
is high. So the coins, bones, phone and crack change with the angle by
themselves. They are illustrations made from simple models, not patients' films,
and must not be used to diagnose anything.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back links to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Teko, IBM Plex Sans Devanagari; both carry Hindi).
- `assets/js/ui.js`: window and coin count (`COINS`), films (`clear()` says which angles show the crack), pockets (`THINGS`), doses (`DOSE`), booking (`PARTS`: name, price, pictures, has a side; `TIMES`). Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-xray, d-pot, e-hand, f-chest, g-calendar, h-envelope, z-build. Joined into `src/scene.js`.

## How it works
- Pot: `data-turn` turns the wheel, `data-win` is the window (x, y, w, h as shares of the scene). Seven coins in `COINS` (d-pot.js); keep that number the same in ui.js.
- Hand: `data-turn` in degrees. A `take` event prints a film into a canvas. The crack is `CRACK` in e-hand.js.
- Chest: `data-off` lists things taken off. Calendar: `data-tear` is hand, chest or back. Envelope: `data-part`, `side`, `name`, `what`, `when`.
- Without WebGL 2, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Where the health facts come from (checked 25 December 2026)
- Adult dose and the days it equals: RadiologyInfo.org, reviewed 15 April 2025 (chest 0.1 mSv, 10 days; lumbar spine 1.4 mSv, 6 months; hand or foot less than 0.001 mSv, less than 3 hours). These use the United States average of about 3 mSv a year; India's differs.
- Two or three pictures from different angles, take off metal, hold still or hold the breath, tell them if pregnant, no radiation stays in the body: RadiologyInfo.org, bone X-ray page.
- Bone and metal look white, air black; babies in the womb and young children are more sensitive: MedlinePlus.
- One view can miss what a second view at a right angle shows: Radiopaedia, orthogonal projection.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real lab uses it
Real name and logo, its AERB licence details for the X-ray machine (AERB licenses
these in India through its e-LORA system) and any clinic registration, who takes
and who reports the films, the list of X-rays with prices, opening hours, a live
list of free times, report times, its own rules for pregnancy, children and
doctor's slips checked by its radiologist, whether it hands over film or a digital
copy, whether it keeps gowns, and the button linked to its WhatsApp number.
