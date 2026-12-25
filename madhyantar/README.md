# Madhyantar: 3D concept site for a neighbourhood sample collection centre

A static, one-page site for a made-up collection centre (blood samples, ECG, BP).
"Madhyantar" (मध्यांतर) is Hindi for interval, the word on the screen halfway
through a Hindi film. The design comes from an old single-screen cinema: pista
paint, bottle-green tiles, red folding seats, pink paper tickets. Everything is
drawn in real 3D by Three.js (no images, videos or model files). Brand, minutes,
hours, services, promises, address and contacts are placeholders. No
accreditation is claimed.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back links to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Anek Devanagari; Yatra One for the Hindi name).
- `assets/js/ui.js`: minutes (`NEED`), opening hours (`OPEN`, `SHUT`, `SUN`), BP mistakes (`BP`), ECG button, the sample's day (`DAY`), seat plan (`HOURS`, `busy`) and the ticket. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-seat (cinema seat, wooden figure), d-room, e-chair, f-heart, g-film, z-build. Joined into `src/scene.js`.

## How it works
- Room: `data-pick` folds seats down and writes the letter board; `data-out` is the total. Minutes on the board are in `ITEMS` (d-room.js) and must match `NEED` (ui.js).
- Chair: `data-bad` lists mistakes, `data-val` sets the column. Poses are joint angles in `SAT` and `mix(...)`.
- Heart: `data-hold` prints by the clock; `fidget` events make the trace ragged. 25 mm a second, 10 mm a millivolt, 72 beats a minute.
- Film: `data-at` (0 to 6) winds the strip; pictures are painted in `ART`.
- Seat plan: taken seats are invented from the date.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Where the health facts come from (checked 25 December 2026)
- BP, most each mistake can add: American Heart Association news, 25 June 2024 (full bladder 33, arm hanging 20, talking 19, crossed legs 15, no back support 5). Five minutes' rest, half an hour without caffeine: CDC.
- ECG is painless and sends no electricity into the body: MedlinePlus. Ten electrodes, keep still, do not talk: NHS Borders. Paper speed: SCST 2014.
- Fasting: MedlinePlus (sugar 8 hours, cholesterol 9 to 12).

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real centre uses it
Real name and logo (with the lab chain's written permission if it is a franchise),
registration and partner lab names, services, hours, real minutes, pickup and
report times, who can come up to the gate, whether a woman technician is always
there, its own fasting advice, a live seat list, and the button linked to its
WhatsApp number.
