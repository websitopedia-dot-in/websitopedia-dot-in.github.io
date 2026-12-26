# Khobo: 3D concept site for a wheat and bajra farmers' company

A static, one-page site for a made-up company between the Gir forest and the sea, near Veraval, Gujarat. "Khobo" (ખોબો) is Gujarati for two cupped hands, and for as much as they hold (Rekhta Gujarati dictionary). English, Gujarati, or both together. Company, loads and details are placeholders. No licence, certificate, grant, scheme or government link is claimed, and no religious building or symbol is shown.

## The idea: one lot of 9,000 grains builds every picture
There are no separate models. The same grains fly apart and settle into the next picture as you scroll: a lion's face, ears, a number, a nilgai or a lion, a winnowing tray, a chhakdo or a truck, and two cupped hands. Rubbing a picture pushes the grains away and they find their way back; dragging sideways turns it.
- The page scrolls normally. Each band is one flat colour with one picture; `grains.js` hands grains from one `[data-s]` slot to the next as the reader moves.
- A choice always shows: picture and buttons sit together in one screen, and `see()` in ui.js brings the picture back if it is not in view. Checked on 17 sizes in all three language settings.
- Plain WebGL2, no Three.js and no build step. Light and shade are worked out ahead for every grain, so there are no shadow maps.

## Files
- `index.html`, `assets/css/site.css` (Kumar One and Mukta Vaani carry both scripts)
- `assets/js/grains.js`: the engine (flight, touch, drawing), the numbers and the winnowing
- `assets/js/ui.js`: choices, words, sums; nothing is sent anywhere
- `assets/js/g-*.js`: nine pictures, made by `src/shapes.py` (`python3 src/shapes.py lion`, needs numpy and scipy). The lion loads first, the rest after it.
- `assets/img/og.jpg`: the picture shown when the link is shared
- Address options for testing: `?l=en|both|gu`, `?lite` (6,500 grains), `?flat` (no WebGL), `?hold` with `KHOBO.settle(3)` (jump ahead three seconds and draw one frame)

## Fallbacks
Without WebGL2 the same grains are drawn flat on a 2D canvas and follow every choice, without flight. Reduced motion skips the flight and the sway. Weak phones get 6,500 grains; a device that can't keep up drops to a coarser picture by itself.

## Where the facts come from (checked 26 December 2026)
- What the area grows. Gir Somnath district (Veraval's district now), ICAR-CRIDA contingency plan, 2016: groundnut 114,300 ha, wheat 70,400, bajra 20,000, cotton 16,500, sugarcane 12,800, pulses 5,100. Wheat 4,015 kg/ha; bajra 1,437 rain-fed, 2,027 rabi, 2,695 summer, 1,993 over all. Sowing: wheat second to fourth week of November; bajra mid June to mid July, and mid October to early November. Junagadh district plan, 2011: also only wheat and bajra as grain cereals. Neither plan lists maize or jowar for grain, so the site leaves them out.
- Seed: bajra 4 kg/ha and summer sowing 15 February to 15 March, demonstrations on 313 Gujarat farms, 2015 to 2019 (Parmar et al. 2019). The same 4 kg is used for monsoon bajra. Wheat 120 kg/ha, trial at Sardarkrushinagar, north Gujarat, 2023 to 2025 (Plant Archives).
- Wheat ready in about 118 days: GW 555, Wheat Research Station, Junagadh (Journal of Wheat Research). "Cut in March" follows from that.
- Sawaj Shakti (GHB 1231), 2020, yellow grain: Junagadh Agricultural University hybrid list. Its acres on the order use the district's average for all bajra.
- Lions and crops: "a majority of the farmers felt that lions helped in reducing crop raiding by ungulates", Frontiers in Ecology and Evolution, 2023 (955 interviews). It also reports livestock losses and growing worry; the footer says so.
- 891 lions in 2025, 507 outside the Gir park and sanctuary: Down To Earth.
- 40 guntha to an acre. Acres for an order = tonnes / district yield.
- Wind, heaps, chhakdo and truck loads are drawn to show the idea, not measured.

## Before a real company uses it
Real name, logo, registration, office and directors with their consent; its own crops, yields and prices; the Gujarati read by a Gujarati speaker; the order message linked to its WhatsApp.
