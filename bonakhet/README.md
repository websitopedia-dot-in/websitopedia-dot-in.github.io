# Bonakhet: 4D concept site for a farmer producer company

A static, one-page site for a made-up growers' company that sells maize, wheat,
pulses and oilseeds. "Bonakhet" (বোনাখেত) plays on the Bengali word bona (বোনা),
which means both to sow and to weave a mat; khet is a field. The setting is the
Cooch Behar plain in north Bengal, known for its sitalpati cane mats. Everything
is drawn in real 3D by Three.js (no images, videos or model files). Brand,
quantities, prices, members, board and contacts are placeholders. No grant, loan,
scheme approval, certificate or government link is claimed.

## Time as the fourth dimension
- **A field 52 weeks long** (`year`): forwards is later. You stand on a date, and the crops ahead are the ones that will stand there then. Rain and cloud hang over their own months. From above, the same year is one woven mat.
- **Seven golas** (`store`): bamboo granaries that fill after each harvest and empty as the crop is sold. The slider is the delivery week.
- **A mat that weaves itself** (`mat`): August to July from left to right. One strip is one member, with a bead for every passbook entry.

## Files
- `index.html`: the page (Google Analytics tag G-CTXTHWFW3K in the head; back links to websitopedia.in at the top and in the footer).
- `assets/css/site.css`: styles (Anek Bangla for both scripts). The switch EN / both / Bengali sets `data-l` on the html element.
- `assets/js/ui.js`: the one calendar for page and scenes (`crops`, `blocks`, `months`, `members`), the store sums, the enquiry check. Nothing is sent anywhere.
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`).
- `src/parts/`: a-head, b-engine, c-people, d-plants, e-year, f-store, g-mat. Joined into `src/scene.js`.

To change a crop date or quantity, edit `crops` and `blocks` in ui.js; the scenes follow.

## Fallbacks
Without WebGL each slot keeps a flat SVG drawing and the dates, store list, form and passbook still work. Reduced motion stops the loops. Phones get a shorter view and fewer plants; low-power ones also ~30 fps and no shadows.

## Where the crop year comes from (checked 25 December 2026)
- Crops grown in Cooch Behar district, areas, yields and 2025 rain by month: Cooch Behar Krishi Vigyan Kendra, district profile (mustard 37,600 ha, maize 14,000, wheat 9,500, lentil 2,530, black gram 1,950, mung 170). It does not list sesame.
- Maize sown 15 November did best, ready in 153 to 160 days: Uttar Banga Krishi Viswavidyalaya (UBKV) trial at Pundibari, The Pharma Journal 2022.
- Sesame sown 2 to 12 March, cut 15 to 28 June: UBKV thesis, Pundibari trials 2013 and 2014.
- Lentil sown in early December, cut in March; summer green gram sown late February to early April: UBKV Regional Research Station (Terai) report 2017-18.
- Mustard third week of October to second week of November, wheat from the second week of November: ICAR-CRIDA plan for Alipurduar, the next district.
- Black gram mid August to mid September: Assam Agricultural University leaflet for the state next door. No Cooch Behar date was found.
- Paddy cut in mid November: UBKV cropping system trial.
- Harvest dates of mustard, wheat, black gram and moong, and the paddy and jute dates, are estimates from the usual length of each crop.

Quantities follow the district's yields for a made-up area of land. Moisture limits, prices and seed costs are samples.

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Before a real company uses it
Real name, logo, CIN, office and board, with each person's consent; its own crop
plan and dates checked by its agronomist; the Bengali read by a Bengali speaker;
real prices and moisture limits; files behind the papers list; a privacy rule for
member data, which should sit behind a sign-in and never on a public page; and
the enquiry button linked to its WhatsApp or email.

## On a phone, a choice shows its change without scrolling

The picture and its date slider sit in one `.stage` box. At 940px wide and below, `.stage` is `position:sticky` under the menu with a solid background, and the choices scroll beneath it. The 3D canvas reads each picture's place on screen every frame, so a sticky slot needs no extra code.

- Store: the seven crops become small tiles that fit under the picture, and the chosen crop's stock (`#s-now`) comes right after them. At 640px and below the seven golas stand in two short rows, and a yellow circle marks the chosen one.
- Members: the name buttons move into the pinned box (`settle()` in `ui.js`).
- Enquiry: the answer moves directly under the delivery week.
- A phone on its side: picture pinned on the left, choices on the right.
- Give the pinned box about half the height below the menu at most (here the picture is 37svh in the store, 27svh for the mat), or the choices have no room.
- Desktop is unchanged.
