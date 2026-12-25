# Tasalli: 3D concept site for a neighbourhood blood test lab

A static, one-page site for a made-up diagnostic lab. "Tasalli" (तसल्ली) is
Hindi and Urdu for reassurance and contentment: being sure, without hurry. The
page takes its colours from the caps of blood tubes, and the home visit scene
from a four-storey Delhi government colony. Everything is drawn in real 3D by
Three.js (no images, videos or model files). Brand, tests on offer, prices,
times, promises, address and contacts are placeholders. No accreditation is claimed.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back links to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Laila, Hind and Kalam from Google Fonts; all three carry Hindi).
- `assets/js/ui.js`: name, tests (`TEST`: name, short code, cap, price, hours without food), tube volumes (`ML`), spin, report rows (`R`: ends of the wire, usual range, texts in English and Hindi), home visit (`WHAT`, `SKY`) and the slip. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-tube, d-hero, e-rack, f-spin, g-wires, h-home, z-build. Joined into `src/scene.js`.

## How it works
- Hero: `data-name` is written on the label. The liquid stays level: its height is worked out from 1,400 points inside the glass at each tilt.
- Rack: `data-tubes` (JSON) lists tubes in the order they are drawn. Tests that share a cap share a tube.
- Spin: `data-done` (0 to 1) paints the layers: serum, gel, cells.
- Abacus: `data-beads` (JSON) holds values and ranges; dragging a bead sends a `bead` event back to ui.js.
- Home: `data-min` sets the light, `data-floor` (0 to 3) lights the stairs up to that floor.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Where the medical facts come from (checked 25 December 2026)
- Hours without food: MedlinePlus (sugar 8, cholesterol 9 to 12, liver 10 to 12, vitamin B12 6 to 8; none for CBC, HbA1c, TSH, vitamin D).
- Usual ranges, adults: MedlinePlus (haemoglobin, TSH, B12, total cholesterol) and NIDDK (HbA1c, fasting sugar up to 99). Labs differ.
- Tubes, order of draw: University of Michigan, Rush and University of Washington lab guides. Rest 30 minutes, spin 10: BD.
- One gold tube for all serum tests, tube volumes and report times are sample figures.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real lab uses it
Real name and logo, registration and partner lab names, test list and prices,
opening hours, home visit area and charges, the lab's own fasting advice and
reference ranges checked by its pathologist, who may give injections and drips,
and the slip button linked to its own WhatsApp number.
