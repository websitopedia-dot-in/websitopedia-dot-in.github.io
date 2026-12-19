# Bulbula Fizz: 3D concept site for an aerated drinks maker

A static, one-page site for a made-up soft drinks brand ("manufacture of
aerated drinks"), built to show flavours to shops and distributors. The can,
glass of soda, ice and fruit slices, PET and returnable glass bottles, crate,
water tank and filters, mixing tank, CO2 cylinder and carbonator, filling line
and the shop cooler are all drawn in real 3D by Three.js (no images, videos or
model files). "Bulbula Fizz", its flavours, figures, prices, terms and contact
details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Shrikhand + Sora from Google Fonts).
- `assets/js/ui.js`: menu, hero flavour cycle, flavour bar, order list, demo form (works without 3D). Flavour names, notes, packs and sample MRPs are at the top of this file.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes. Flavour colours are in `FLV`.
- `favicon.svg`: bubble mark.

## How it works
- Hero: the flavour changes every ~5 seconds (ui.js sends `heroflavour`). The can spins to the new label, tips and pours into the glass, then floats back. Scrolling also tips the can and fills the glass. The page tint follows the flavour.
- Flavour bar: the chips set `data-flavour` on the 3D slot and send `flavourchange`; the bottle and can spin and change. "Add to my order list" ticks the same flavours in the enquiry form, and the menu button shows the count.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the floating, bubbles, pour loop and machines. Low-power phones get fewer bubbles and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
