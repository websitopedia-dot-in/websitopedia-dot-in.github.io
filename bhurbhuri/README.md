# Bhurbhuri: 3D concept site for a natural farming producer company

A static, one-page site for a made-up company in Mandla, Madhya Pradesh. "Bhurbhuri" (भुरभुरी) is Hindi for crumbly, as good earth is when you hold it. Everything is drawn in real 3D by Three.js (no photos, videos or model files). English and Hindi, one at a time. Company, land, orders and contacts are placeholders. No certificate, grant, scheme or government link is claimed.

## The idea: the picture never leaves the screen
One block cut out of a field stays pinned the whole way down: above the text on a phone (45% of the screen height), beside it on a wide screen or a phone held sideways. Every control sits below or beside it, so anything you can tap, you can also see working. The yellow strip under the picture says the result in words.
- Heights use `svh`, so the picture does not jump when the phone's address bar hides.
- A tap always switches the picture to its own part of the page first (`own()` in ui.js).

## Parts (data-view)
hero · clod (drop test) · roots (8 crops, deep or shallow field) · pair (second crop between wheat rows) · cover (bare or straw, rain or noon) · drum (jeevamrit) · order (one block = one acre)

## Files
- `index.html`, `assets/css/site.css` (Eczar and Amiko carry both scripts)
- `assets/js/ui.js`: state, all words that change, the sums. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`)
- `src/parts/`: a-head, b-earth (soil shader), c-roots, d-plants, e-stands, f-props, g-main

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Fallbacks
Without WebGL a flat drawing follows the same choices. Reduced motion jumps to the end of each change. Weaker phones get no shadows, fewer plants and about 30 fps.

## Where the facts come from (checked 26 December 2026)
- Mandla soils (55.7% shallow, 22.9% deep), sowing weeks (rain-fed), district yields for 2008-09 (wheat 929 kg/ha, chickpea 628, lentil 408, mustard 828, linseed 346, kodo-kutki 233, rice 696, maize 1179): ICAR-CRIDA contingency plan for Mandla, 2013. The plan has no sowing week for linseed, only "early rabi".
- Basalt under about 92% of the district, clayey and black cotton soils: Central Ground Water Board, Mandla profile.
- Root depths: FAO Irrigation and Drainage Paper 56, table 22 (wheat uses the spring wheat row, mustard the rapeseed row, linseed the flax row). The drawing shows the deepest figure. Kodo mean root depth 35 cm: Indian Farming (ICAR).
- Pairing crops of different root depths: NITI Aayog natural farming training manual, 2026.
- Natural farming plots had more earthworms and wetter soil, and were cooler in two of three seasons: Duddigan et al. 2023, 28 farms in Andhra Pradesh. Not measured in Mandla.
- Straw kept sowing-depth soil 1.4 to 12.7 °C cooler: Sekhon et al. 2005, Ludhiana (under soybean, loamy sand).
- Jeevamrit, 200 litres for one acre, 48 hours, twice a month: NIOS lesson. Other leaflets say 4 to 7 days.
- Drop test from one metre: FAO field exercise on soil structure.
- Acres for an order = tonnes / district yield. Natural farming yields may differ.
- The rain, wetness, worm numbers and thermometer are drawn to show the difference, not measured.

## Mandla's art
Gond and digna wall art belongs to this area. It is not imitated here. A real company could commission a Mandla artist and credit them by name.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; its own crops, yields, prices and jeevamrit method checked by its farmers or the local KVK; the Hindi read once by the owner; the order message linked to its WhatsApp.
