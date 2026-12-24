# Lapat: 3D concept site for a Delhi lane restaurant

A static, one-page site for a made-up restaurant that cooks momos, noodles,
tandoori and dal. "Lapat" (लपट) is Hindi for the leap of a flame, and for a
smell carried on the breeze. The look comes from a small Delhi kitchen: a
haldi-yellow wall with a maroon oil-paint band, blue gas flames, steel, and
white enamel plates with a blue rim. Everything is drawn in real 3D by
Three.js (no images, videos or model files). Brand, menu, prices, times,
promises, address and contacts are placeholders.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back link to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Tillana, Khand and Martel Sans from Google Fonts; all three carry Hindi).
- `assets/js/ui.js`: the fires (`FIRE`), the menu in English and Hindi (`MENU`), ready tables (`SETS`), plate prices (`mixNow`, `ADD`), the order message (`slip`) and the walk (`STOPS`). Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-fire (flames, coals, steam), d-food (every dish), e-momo, f-mix, g-line (kitchen), h-table, i-lane, z-build. Joined into `src/scene.js`.

## How it works
- Kitchen: `data-st` (all, steam, wok, coal, slow) moves the camera to one fire and turns the others down.
- Momo: `data-pleat` (0 to 18) closes the dough fold by fold; `data-fill` and `data-fire` change the filling and how it is cooked.
- Plate: `data-mix` (0 rice, 100 noodles), `data-hot` (0 to 3), `data-add`.
- Table: `data-items` is a list like `thukpa:veg@full`; the first 12 plates are drawn. A new menu item needs a picture key that `dish()` in d-food.js knows.
- Lane: `data-t` (0 to 1) walks from the metro to the door.
- Without WebGL, each slot keeps its flat SVG drawing. Reduced motion stops the loops. Low-power phones get ~30 fps, no shadows and fewer grains.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real restaurant uses it
Real name and logo, FSSAI licence number, full menu and prices, opening times,
veg and non-veg marks checked item by item, the separate-kitchen promise
confirmed, and the order button linked to the restaurant's own WhatsApp number.
