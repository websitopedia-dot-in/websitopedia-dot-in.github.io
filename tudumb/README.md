# Tudumb: 3D concept site for a rice and guava farmers' company

A static, one-screen site for a made-up company in Gondia, Maharashtra. "Tudumb" (तुडुंब) is Marathi for full to the brim, said of a tank after good rain. English, Marathi, or both side by side. Company, members, stock and contacts are placeholders. No licence, certificate, grant or government link is claimed.

## The idea: two cranes, two languages
A pair of sarus cranes stands in a village tank. The left one goes with English, the right one with Marathi. They walk from place to place: rain, rice, guava, year, members, order, visit (each has its own link, such as `#order`).

## Files
- `src/words.py` writes `index.html` (every fixed line in both languages): `python3 src/words.py`
- `assets/js/ui.js`: state, changing words, sums; nothing is sent anywhere
- `src/scene.js` builds `assets/js/scene.min.js`: `npm i three@0.187.0 esbuild`, then
  `npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js`
- Testing: `?l=en|both|mr`, `?lite`

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; its own yields and prices; organic only with a certificate; no "basmati" on rice grown outside the protected area; the Marathi read by a Marathi speaker; a real place to store member details, with consent. Do not collect Aadhaar numbers on a website form.
