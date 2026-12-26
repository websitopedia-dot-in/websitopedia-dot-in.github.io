# Ombi: 3D concept site for a wheat farmers' company that also mills

A static, one-page site for a made-up company in Nashik, Maharashtra. "Ombi" (ओंबी) is Marathi for an ear of wheat. Everything is drawn in real 3D by Three.js (no photos, videos or model files). English and Marathi, one at a time. Company, mill, members, sacks and contacts are placeholders. No licence, certificate, grant, scheme or government link is claimed.

## The idea: one stone, seven turns
The whole site stands on a jate, the black stone hand mill. Seven stops stand round the rim of the big lower stone, and scrolling (or dragging sideways) turns it until the next stop faces you. The upper stone grinds as it goes. The canvas stays put; words sit above the picture and buttons below it (beside it on wide screens and phones held sideways), so every choice shows without scrolling.
- One swipe or one turn of the wheel is one stop: `settle()` in ui.js finishes the turn. A sideways drag sends `omb-go`.
- ui.js measures the part of the screen that words and buttons leave free (`OMB.free`) and scene.js fits each stop's box into it.
- Panels are 100svh and the picture 100lvh, so nothing jumps when the address bar hides.

## Stops
ear · names (5 Niphad wheats on a relief of the district) · star (day 0 to 105, Chitra at 5 am) · mill (3 gaps, turn by button or by hand; the upper stone opens when it stops) · sieve (0 to 280 g taken out) · kitchen (5 dishes; the choice also sets the product in the order) · order (4 products, 1 to 20 tonnes, every sack drawn)

## Files
- `index.html`, `assets/css/site.css` (Jaini and Cambay for English, Inknut Antiqua and Hind for Marathi), `assets/js/ui.js` (state, words, sums; nothing is sent anywhere)
- `assets/js/scene.min.js`: the 3D bundle (Three.js r187 + `src/scene.js`)
- `src/parts/`: a-head, b-stone (stones, flour, hills), c-wheat (grain, ear, leaf), d-field (stops 0 to 2), e-mill (3 to 6), f-main (camera, light, loop)
- `assets/img/og.jpg`: the picture shown when the link is shared

## Rebuild the 3D bundle
    cat src/parts/*.js > src/scene.js
    npm i three@0.187.0 esbuild
    npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Fallbacks
Without WebGL a flat drawing follows the same choices. Reduced motion jumps to the end of each change. Weak phones (or `?lite`) get no shadows and fewer plants; a device that can't keep up drops to a coarser picture by itself.

## Where the facts come from (checked 26 December 2026)
- Five varieties, their type, year, yield and use: Agricultural Research Station, Niphad (MPKV), page of August 2026. Trimbak (NIAW 301) 2001, 40 to 45 q/ha irrigated; Panchavati (NIDW 15) durum 2002, 12 to 14 rain-fed; Godavari (NIDW 295) durum 2005, 48 to 50 irrigated; Tapovan (NIAW 917) 2005, 45 to 50 irrigated; Kadava (NI 9947) 1995, 40 to 42 late sown. That the names are also places and rivers of the district is plain from the map; no source was read on why they were chosen.
- Sowing irrigated wheat in the first half of November: MPKV weather advice for Nashik, 14 November 2025.
- Ears at 58 days, ripe at 105 (range 93 to 114): Journal of Wheat Research (ICAR) on Phule Sampanna, another Niphad wheat. Used as a typical figure for the slider.
- Where Chitra stands at 5 am: calculated in d-field.js from the star's position (Wikipedia: 13h25m, -11.16 degrees; the Latin name means an ear of grain; Chitra in India) for 20.0 N, 73.79 E.
- Whole meal 100%, white flour 72% of the grain: FAO food composition tables. Endosperm 83%, bran 14%, germ 2.5%: North Dakota State University.
- Durum preferred for daliya, sevaiyan and suji-halwa: Indian Farming (ICAR). Kurdai method: Madhura's Recipe.
- Acres = tonnes / 1.529 t a hectare (Nashik district average 2004 to 2008): ICAR-CRIDA contingency plan for Nashik, 2011. Newer yields are probably higher.
- Grinding early in the morning, ovi, over 110,000 songs written down: Grindmill Songs Project, People's Archive of Rural India.
- The relief map, the size of the pieces in the mill and the size of the heaps are drawn to show the idea, not measured.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; whether it mills at all, and which products; its own varieties, yields, prices and food licence; the Marathi read by a Marathi speaker; the order message linked to its WhatsApp.
