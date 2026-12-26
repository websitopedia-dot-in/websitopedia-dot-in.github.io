# Rua: 3D concept site for a rice farmers' company

A static, one-page site for a made-up company in Kendujhar (Keonjhar), Odisha. "Rua" is Odia for planting out young rice. English, Odia, or both together. Company, members, stock and contacts are placeholders. No licence, certificate or government link is claimed.

## The idea: the land is the menu
Rice terraces seen from above, with the name planted in dark rice. Drag the land, zoom, or tap a flag; the words come on one white sheet.
Places: home, rices, season, heaps, kitchen, order, visit (each has its own link, such as `#order`).

## Files
- `index.html`: every fixed line in both languages
- `assets/css/site.css`: Familjen Grotesk and Noto Sans Oriya
- `assets/js/land.js`: the shape of the land; `assets/js/ui.js`: state, words, sums (nothing is sent anywhere)
- `assets/js/scene.min.js`: the 3D bundle (Three.js), minified; its readable source is not in this repository
- `assets/img/og.jpg`: the picture shown when the link is shared
- Testing: `?l=both|or`, `?flat` (no WebGL)
- After changing a css or js file, raise its `?v=` number in `index.html`

The earlier design (still waterline) is in the git history, commit cbb8113.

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
