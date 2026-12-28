# Jaak: 3D concept site for a crop and animal farmers' company

A static, one-page site for a made-up company in Kamrup, Assam. "Jaak" (জাক) is Assamese for a herd or flock, animals that live and feed together. English, Assamese, or both. Company, members, stock, meeting day and contacts are placeholders. No licence, certificate, grant, scheme or government link is claimed.

## The idea: a board where each square feeds the next
No scrolling page, no stops, no menu, no single hero picture. The screen is a board of flat coloured squares, each a small 3D scene of its own: field, cowshed, compost, pond, goats, garden, order cart and the name square. Straw, dung, compost, leaves, husk and mud keep crossing the borders from one square into the next.
- Tap a square: it grows, the others shrink round it and stay alive (a strip along the bottom on phones). A white sheet beside or below the picture holds words and controls, so every choice shows without scrolling.
- Inside a square, the way on is by what it "Gets" and "Gives": follow the straw to the cows, the dung to the compost.
- "Take one away": remove cows, goats, ducks or compost and every other square changes and says what it misses.

Look: lilac, yellow, orange, pink, green, blue, red on white; ink #1c1233. Atma (headings) and Hind Siliguri carry both scripts.

## Squares (each has its own link, such as `#cows`)
field (winter rice, mustard, summer rice) · cows (1 to 6, give straw) · compost (day 0 to 80) · garden (three heights) · goats (throw leaves) · pond (½ to 2 bigha, call the ducks) · order (six goods on the cart, copies a message) · about

## Files
- `src/build.mjs` writes `index.html` with every fixed line in both languages: `node src/build.mjs`. Raise `V` there after changing css or js.
- `assets/js/ui.js`: where every square goes, state, changing words, sums. Nothing is sent anywhere.
- `src/bake.mjs` shapes the cow, goat, duck and fish from soft round forms and saves them in `src/herd.js`
- `src/main.js` + `src/parts/` (a-herd, b-kit, c-squares): the 3D, one canvas drawn square by square
- `assets/img/`: `og.jpg` for shared links; the others are used only where 3D can't start
- Testing: `?l=en|both|as`, `?lite`, `?flat` (no 3D), `?still` with `JAAK.run(seconds)`

## Rebuild the 3D bundle
    npm i three@0.187.0 esbuild
    npx esbuild src/main.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js

## Fallbacks
Without WebGL each square shows a still picture; the words still follow every choice. Reduced motion stops the crossing things and jumps to the end of each change. Weak phones get no shadows and fewer plants; a slow device drops to a coarser picture by itself.

## Where the facts come from (checked 28 December 2026)
- Kamrup crops: paddy 1,40,383 ha, rapeseed and mustard 15,820 ha; also potato, black gram, maize, banana, lemon, cabbage, brinjal, arecanut, jackfruit. kamrup.assam.gov.in, Agriculture & Horticulture.
- Seasons: sali June to November, boro November to May (irrigated), mustard about November to February after sali: Assam Agricultural University, rkbassam.aau.ac.in, cropping system.
- Compost or FYM 10 t/ha for rice: AAU package of practices, kharif 2021 (KVK Udalguri).
- Compost in about 75 days: dung and waste 3:1, 15 to 20 days before the worms, 55 to 60 days after: Indian Farming (ICAR), KVK near Kolkata. Not measured in Assam.
- 10 to 12 kg of dung a cow a day: NITI Aayog gaushala report, 2023. The month figure uses 11 kg and 30 days. Small Lakhimi cows may give less.
- Lakhimi cattle, small, brown or grey, straight horns: dairyknowledge.in (NDDB).
- 240 to 300 ducks a hectare of water: AAU, fish cum duck farming. 7.5 bigha to a hectare: the seed and fertiliser rates in AAU's rabi package.
- Bari: vegetables near the house, banana and citrus next, arecanut and jackfruit outside: CPR Environmental Education Centre.
- About 95% of nitrogen returned on a 0.43 ha mixed farm at Umiam, Meghalaya: Indian Farming (ICAR Research Complex for NEH).
- Jaak = herd or group of animals living and feeding together: Xobdo dictionary.
- How fast plants fade or heaps change when something is taken away is drawn to show the idea, not measured.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; which crops and animals its members really have; its own yields and prices; a food licence if it sells milk, eggs or fish; the Assamese read by an Assamese speaker; the order message linked to its WhatsApp.

The `src/` folder is kept outside this repository.
