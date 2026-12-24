# Adunu: 4D concept site for a farm support company

A static, one-page site for a made-up company that builds shade-net houses and
drip lines for small farmers, visits through the season and buys the crop.
"Adunu" (Telugu అదును) means the right time for a farm job. The setting is the
Krishna delta. Everything is drawn in real 3D by Three.js (no images, videos or
model files) and every scene is a function of time, so it runs forwards and
backwards. Brand, prices, dates, quantities, promises and contacts are placeholders.

## Four clocks
- **A year** (`farm`): the calendar at the foot of the page, 1 June to 31 May, opens on today's date. It drives the farm, the weather, the neighbours' paddies, the page colour, the year sheet and the plant in the soil block.
- **A day** (`soil`): drip, wet soil and the sensor reading, 5 AM to 8 PM.
- **Two weeks** (`spot`): leaf spots across 60 plants, with three endings (somebody looks on day 3, day 8 or never).
- **48 hours** (`trip`): picked, graded, weighed, on the road, sold, paid.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Paytone One, Commissioner; Mandali for Telugu).
- `assets/js/ui.js`: page colours by date (`SKY`), the 27 karthes (`KAR`), captions in English and Telugu (`SAY`), year sheet (`ROWS`), soil readings (`M0`), the trip (`TR`), plan dates and prices (`plan`). Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-people, d-grow (plants, trees, vehicles), e-farm (`PLAN` holds the farm's dates), f-soil (soil and leaf spots), g-trip, z-build. Joined into `src/scene.js`.

The dates in `PLAN` / `PICK1` / `PICK2` / `PICKF` (scene) and `SAY` / `ROWS` (page) must agree.
The leaf-spot sum is written twice, in f-soil.js (`SICK`) and ui.js (`TI`); keep them the same.
To move the farm elsewhere, change the crops, dates, palms, paddies and canal in e-farm.js and the place in the footer.

## Fallbacks
Without WebGL each slot keeps a flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps and no shadows.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real company uses it
Real name and logo, real prices and terms, crops and dates checked by their
agronomist, the Telugu lines read by them, and the plan form linked to WhatsApp.
