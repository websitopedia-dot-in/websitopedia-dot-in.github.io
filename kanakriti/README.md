# Kanakriti Jewel Works: 3D concept site for a jewellery manufacturer

A static, one-page site for a made-up company that manufactures jewellery in
gold, silver and gold-plated (metal clad) metal, with precious and
semi-precious stones. The casting tree, flask and crucible, the six ranges
(gold chains, bridal choker, silver payal, gemstone ring, plated bangles,
chandbali earrings), the six making steps (resin print, casting, filing,
stone setting, polishing, laser hallmark), the purity ingot and column, the
gem tray and the trade case are all drawn in real 3D by Three.js (no images,
videos or model files). "Kanakriti", the figures, order sizes, lead times,
address and contact details are placeholders.

## Files
- `index.html`: the page (back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Marcellus + Manrope from Google Fonts).
- `assets/js/ui.js`: menu, metal picker (moves on by itself every 4.5 s until tapped), purity chips, stone chips, order planner (sample MOQs and lead times), demo enquiry form. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/scene.js`: source of the 3D scenes. `src/parts/` holds the two pieces it was assembled from (the engine head and the new scenes).
- `favicon.svg`: ring and stone mark.

## How it works
- Hero: the metal buttons set `data-metal` (wax, g22, rose, silver, plated) on the 3D slot and send `viewchange`. The whole casting tree changes colour and shine; the crucible glows and sparks when a metal is chosen.
- Purity: the chips set `data-mix` (gold, silver, copper, zinc %), `data-stamp` and `data-col`. The ingot recolours, the stamp changes and the column fills to the mix. Mixes are typical values for illustration.
- Stones: the chips set `data-gem`; that stone lifts out of the tray and turns.
- One fixed, transparent canvas draws each `[data-view]` slot with its own scene. Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops and turning. Low-power phones get ~30 fps.

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Hosting
Works as-is on GitHub Pages or any static host. Before going live: real
company name and logo, ranges, MOQs and lead times, hallmarking and
certification details, figures, address and map, social links, and connect
the enquiry form to email, a form service or WhatsApp. When added to
websitopedia.in, add the Google Analytics tag used on the other pages.
