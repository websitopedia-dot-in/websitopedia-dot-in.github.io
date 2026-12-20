# Arogika Multispeciality Clinic: 3D concept site for a multispeciality clinic

A static, one-page site for a made-up clinic. The clinic floor (reception,
consultation room, lab, pharmacy, entrance and garden) with a patient walking
through a visit, the 11 department models, the X-ray, ECG monitor and
medicines, and the token machine are all drawn in real 3D by Three.js (no
images, videos or model files). "Arogika", the doctors' roles, timings,
prices, address and contact details are placeholders. No doctor names, photos,
reviews or testimonials.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Lexend + Onest from Google Fonts).
- `assets/js/ui.js`: menu, visit steps, department chips and details (`SPECS`, with session times per weekday), booking form with time slots and token number, quick question form (all work without 3D). Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes.
- `favicon.svg`: teal plus mark.

## How it works
- Hero: the 5 step buttons set `data-step` (0 book, 1 check in, 2 doctor, 3 tests, 4 medicines) on the 3D slot and send `stepchange`. The patient walks through the doors and the corridor to that room (`SPOTS` in scene.js), the room floor glows and a pin and ring mark the spot. Moves on by itself every 5.2 s until someone taps a step.
- Departments: the chips set `data-spec` and send `specchange`; the old model shrinks away and the new one pops in on a turntable.
- Booking: picking a department and date lists 20-minute slots for that day's sessions (some shown as booked, seeded by date). Sending the demo form sets `data-token` (department letter + slot number, e.g. C-02) and adds 1 to `data-ring` on the token slot; the machine screen shows the token and a ticket prints.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops walking, beating and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
doctor profiles and photos, timings, prices, address and map, social links,
and connect the booking and question forms to the clinic's system, a form
service or WhatsApp.
