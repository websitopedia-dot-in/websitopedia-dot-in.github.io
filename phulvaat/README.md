# Phulvaat: 3D concept site for an organic cotton farmers' company

A static, one-page site for a made-up company below the Satpura hills in Vidarbha, Maharashtra. "Phulvaat" (फुलवात) is Marathi for the small round wick rolled by hand from cotton; phul is flower, vaat is wick. Everything is drawn in real 3D by Three.js (no photos, videos or model files). English and Marathi, one at a time. Company, members, bales and contacts are placeholders. No certificate, grant, scheme or government link is claimed.

## The idea: one walk, one screen at a time
Eight stops stand in one long field, and scrolling walks the camera from dawn to lamplight. The canvas stays put; the words sit above the picture and the buttons below it (beside it on wide screens and phones held sideways), so every choice shows without scrolling.
- One swipe or one turn of the wheel is one stop: `settle()` in ui.js finishes the step. No CSS scroll-snap (it swallowed single wheel turns).
- ui.js measures the part of the screen that words and buttons leave free (`PHU.free`) and scene.js fits each stop's box into it.
- Panels are 100svh and the picture 100lvh, so nothing jumps when the address bar hides.

## Stops
boll · flower (5 stages) · guards (5 toggles, moths get fewer) · pick (dew or sun, plastic or cotton) · gin (slider, 0 to 100 kg) · press (3 presses) · order (1, 5, 10, 25 bales) · lamp (roll, light)

## Files
- `index.html`, `assets/css/site.css` (Modak and Mukta carry both scripts), `assets/js/ui.js` (state, words, sums; nothing is sent anywhere)
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`)
- `src/parts/`: a-head, b-fluff (cotton made of thin shells), c-plant, d-world, e-field (stops 0 to 3), f-yard (4 to 7), g-main (camera, light, loop)

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Fallbacks
Without WebGL a flat drawing follows the same choices. Reduced motion jumps to the end of each change. Weak phones (or `?lite`) get no shadows and fewer plants; a device that can't keep up drops to a coarser picture by itself.

## Where the facts come from (checked 26 December 2026)
- Rain-fed cotton sown 20 June to 15 July in Buldhana district: ICAR-CRIDA contingency plan for Buldhana.
- Squares 4 to 5 weeks after planting, first flower 60 to 70 days, green boll full size about 21 days after flowering, open 45 to 65 days after: National Cotton Council (USA), growth and development page. General figures, not measured in Buldhana.
- Flower white or yellow, pink the next day; marigold, maize and pulses as companions: FiBL organic cotton crop guide.
- Marigold masks the smell of cotton, maize border against sucking pests, cowpea for ladybirds, 10 bird perches a hectare (4 an acre): Vikaspedia, pest management in organic cotton. 2 pheromone traps an acre: ICAR-CICR weekly advisory for Akola, 29 Oct to 4 Nov 2026.
- Pick fully open, dry bolls in sunshine, not in dew; no plastic bags; dry in shade: same CICR advisory.
- 34% lint and about 63.5% seed by weight; 170 kg to a bale: NCDEX kapas performance review 2024-25. Five quintals a bale is 170 / 0.34. The missing 2.5% is not explained there, so the site doesn't explain it.
- Two leather rollers, seed falls through: Bajaj Steel paper on double roller gins.
- Sitadahi (doll of cotton in a cradle tied to the plants, curd rice): The Hitavada, 13 Nov 2026.
- How many moths, birds and beetles are drawn is for show, not measured.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; its own members, varieties, prices and certificate; whether it gins and presses itself or uses a ginning mill; the Marathi read by a Marathi speaker; the order message linked to its WhatsApp.
