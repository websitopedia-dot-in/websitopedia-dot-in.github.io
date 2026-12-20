# Hemaratna Gold & Diamonds: 3D concept site for a jeweller

A static, one-page site for a made-up gold and diamond jeweller. The
solitaire ring on its velvet stand, the loose diamond, the jhumkas, kada
bangles, halo pendant, diamond studs, mangalsutra, gold coins, gold bars and
the ring that goes from design to polish are all drawn in real 3D by
Three.js (no images, videos or model files). "Hemaratna", its rates, prices,
savings plan and contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Bodoni Moda + Urbanist from Google Fonts).
- `assets/js/ui.js`: menu, metal picker, 4 Cs buttons and text, price estimator, craft steps, savings plan calculator, demo visit form (all work without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes. Metal colours are in `METALS`, diamond tints in `TINTS`, carat sizes in `CARAT_MM`.
- `favicon.svg`: diamond mark.

## How it works
- Hero: the ring turns on its cushion; "Try it in" changes `data-metal` on the 3D slot and sends `metalchange`, and the metal fades to yellow gold, rose gold, white gold or platinum.
- 4 Cs: the buttons set `data-carat`, `data-color`, `data-clarity` and `data-cut` on the slot and send `diamondchange`. The stone grows to its size in mm, takes a warmer tint, shows small inclusions and loses some sparkle for lower grades.
- Gold rate: the estimator reads the rates from the table (`data-rate`), so changing the table changes the estimate. GST is taken at 3% on gold value plus making charges.
- Craft: the step buttons set `data-step` and send `stepchange`; the ring goes from a wireframe to dull cast gold, the diamond drops in and the claws close, then it polishes to a shine. The steps also move on by themselves while the section is on screen, until someone taps one.
- Gold and diamonds reflect two small "studios" built in code (`studioEnv`, `stoneEnv`), which give the sharp highlights.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the turning, swinging and twinkling. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: put the
real daily gold rate into the table (or load it from a sheet), and connect the
visit form to a form service or WhatsApp.
