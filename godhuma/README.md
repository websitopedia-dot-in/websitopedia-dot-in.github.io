# Godhuma Wheat Growers: 3D concept site for a wheat farmer producer company

A static, one-page site for a made-up farmer producer company that grows
wheat. The field diorama with a combine harvester going round it, the wheat
grain that opens to show bran, endosperm and germ, the four wheat types
(Sharbati, Lokwan, Kathia durum, Khapli), the plant that grows through six
stages in a cut-away block of soil, the tractor with seed drill, the sacks on
a platform scale and the steel silos are all drawn in real 3D by Three.js (no
images, videos or model files). "Godhuma", its figures, prices and contact
details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Rozha One + Hanken Grotesk from Google Fonts).
- `assets/js/ui.js`: menu, growth-stage buttons and text, demo enquiry form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes. Wheat type colours are in `TYPES`, growth stages in `STAGES`.
- `favicon.svg`: sun and wheat ear mark.

## How it works
- Hero: the combine harvester drives two laps of a spiral round the field, cutting the stalks to stubble; its grain tank fills. It then goes back to its corner and the field grows back green, then gold, and the loop starts again (about 25 seconds).
- Grain: the grain splits open as its section scrolls up the screen.
- Season: the stage buttons set `data-stage` on the 3D slot and send `stagechange`; the plant grows to that stage. The stages also step on by themselves while the section is on screen, until someone taps a button.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion shows the harvester half way round and stops the swaying, machines and auto stages. Low-power phones get fewer stalks and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
