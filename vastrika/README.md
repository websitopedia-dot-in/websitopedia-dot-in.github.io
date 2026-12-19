# Vastrika Apparel: colourful 3D concept site

A static, one-page site for a made-up garment maker ("manufacture of textile
garments, wearing apparel and clothing accessories"): T-shirts and polos,
shirts, kurtas, kidswear, denim and accessories. The dress form with its
twirling printed dress, garments on hangers, folded tees, cap and belt,
colour lab T-shirt, sketch board, cutting table, sewing machine, carton,
fabric rolls, spools and buttons are all drawn in real 3D by Three.js (no
images, videos or model files). "Vastrika Apparel", its figures, rates,
timings, claims and contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Unbounded + Plus Jakarta Sans from Google Fonts).
- `assets/js/ui.js`: menu, colour lab buttons and demo form (works without 3D).
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes.
- `favicon.svg`: rainbow V mark.

## How the 3D works
One fixed, transparent canvas draws each `[data-view]` slot with its own small
scene. Without WebGL, each slot keeps its flat SVG drawing. In the hero, the
dress twirls and flares as you scroll (and every 12 seconds on its own), its
print changes, and the spools and buttons spiral up. In the colour lab, the
buttons set `data-color` and `data-print` on the slot and the T-shirt changes.
Every product and step can be dragged to turn it. Reduced motion stops the
idle movement; low-power phones get fewer buttons and ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. The enquiry form is a demo:
connect it to a form service before going live.
