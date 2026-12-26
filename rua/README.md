# Rua: 3D concept site for a rice farmers' company

A static, one-page site for a made-up company in Kendujhar (Keonjhar), Odisha. "Rua" (ରୁଆ) is Odia for planting out young rice (Amarkosh Odia dictionary). English, Odia, or both together. Company, members, stock and contacts are placeholders. No licence, certificate, grant, scheme or government link is claimed. No tribal or local art is copied.

## The idea: the water shows what the field will become
One waterline crosses the screen and stays there. Above it stands the field now; in the water hangs its future, a different 3D scene, not a true reflection. Seedlings above, the ripe crop below.
- Scrolling (or dragging sideways) slides everything along the line, words and field together. One swipe is one stop.
- The round button on the line turns the world over, so the harvest stands on top. The inks swap with it.
- In "both", English stands in the sky and Odia lies in the water.
- Words stay above the picture and buttons below it (beside it on wide screens and phones held sideways), so every choice shows without scrolling. ui.js measures the free room (`up`, `down`), scene.js fits each picture into it.

## Stops
field · land (4 rices; the choice regrows the plant in the water) · days (23 to 120; at 120 field and water match and the line fades) · grain (arua, usuna, chuda, mudhi) · plate (4 pakhalas) · again (straw stack, next year's seedlings) · order (rice, 1 to 20 tonnes; every acre and every sack drawn; copies a message)

## Files
- `index.html` (written by `python3 src/words.py`, which holds every fixed line in both languages), `assets/css/site.css` (Alkatra for English headings only: it breaks Odia joined letters; Baloo Bhaina 2 for Odia and small words)
- `assets/js/ui.js`: state, words, sums, movement; nothing is sent anywhere
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`)
- `src/parts/`: a-head, b-water (sky, hills, water, rings, rain, all in one shader), c-rice (plants bent and ripened on the graphics card by one number, the age), d-stops, f-main (camera, light, loop)
- `assets/img/og.jpg`: the picture shown when the link is shared
- Testing: `?l=en|both|or`, `?lite`, `?flat` (no WebGL), `RUA.jump=1` (skip easing)

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Fallbacks
Without WebGL a flat drawing follows every choice. Reduced motion jumps to the end of each change. Weak phones get fewer plants and ~30 fps; a device that can't keep up drops to a coarser picture by itself.

## Where the facts come from (checked 26 December 2026)
- Kendujhar paddy land, monsoon 2017-18: 55,000 ha high, 93,000 middle, 39,000 low (Odisha Agriculture Statistics 2017-18). That is why Naveen, a middle-land rice, carries the slider.
- Varieties, ICAR-CRRI Cuttack lists: Sahbhagi Dhan 105 days, 3.5 to 4 t/ha, upland; Naveen 115 to 120 days, 4 to 5 t/ha in the monsoon; Swarna Sub1 143 to 145 days, about 5 t/ha, flood-prone shallow lowland; Nua Kalajeera 145 to 150 days, 2.8 to 3 t/ha, black, scented, lowland.
- Naveen on middle land; middle land takes 115 to 135 days, upland 80 to 100: technical bulletin 16 on Odisha rice (AgEcon Search 287645).
- Sowing second week of June to first week of July; red soils 41%, lateritic 29%; monsoon rice 1,996 kg/ha, 2005 to 2010: ICAR-CRIDA contingency plan for Kendujhar. Acres = tonnes of rice / 1.996 t; read as milled rice, which the plan does not state. If it means paddy, about half as many acres again are needed. Newer yields are probably higher.
- Seedlings 21 to 25 days old: OUAT advice, July 2025 (for Dhenkanal). Ripening takes about 30 days after flowering, the stage before about 35: Assam Agricultural University.
- 67 kg of rice from 100 kg of paddy: Comptroller and Auditor General report 31 of 2015.
- Parboiling: FAO, Rice in human nutrition. Mudhi from parboiled rice, chuda: Wikipedia. Pakhala, its kinds, 8 to 12 hours, usuna by custom, bell-metal bowl (kansa): Wikipedia and Lost Recipes of Odisha.
- The hills, the size of the heaps and how the ears are drawn show the idea, not measurements.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; its own varieties, yields and prices; whether it mills, or makes chuda and mudhi; the Odia read by an Odia speaker; the order message linked to its WhatsApp.
