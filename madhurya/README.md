# Madhurya: 3D concept site for a traditional sweets and snacks brand

A one-page shop for a made-up Indian sweets, snacks and foods brand. Every sweet,
snack, jar, bottle, box and scene is drawn in real 3D by Three.js from code, so the
site has no photos, videos or 3D model files to download. GSAP drives the scroll
and text animations.

**Madhurya is a sample name.** Products, pack sizes, reviews, the brand story, the
"why choose us" lines and all contact details are placeholders. No prices,
ingredients, certifications or nutrition facts are shown: those fields are empty
in the product data until the business fills them in.

## What is on the page
1. Hero: floating ghee laddus, kaju katli, kalakand and barfi on a brass thali, a
   ghee stream, nuts and saffron, all following the mouse and scroll.
2. Product collection: seven categories (sweets, mixtures, biscuits, pickles,
   beverages, chocolates, frozen), each with its own 3D piece.
3. Shop: all products with filter chips, Add to cart and a product page.
4. Signature sweets: ghee laddu, kalakand, kaju barfi and halwa to turn and tilt.
5. Heritage: arch, rangoli ring and a brass kadhai being stirred.
6. Why choose us: five cards (placeholder copy).
7. Best sellers, featured, collections and sample reviews.
8. Festival gifting: an opening gift box, diyas, marigold petals and string lights.
9. Contact: details, WhatsApp, a map that loads only on request, and an enquiry form.
10. Product detail (opens over the page): 360° viewer, description, ingredients,
    pack sizes, price, quantity, Add to cart, Buy now and related products.
11. Cart drawer: kept in the browser; sends the order on WhatsApp, or to the PHP
    backend when it is switched on.

## Files
```
index.html               the page
privacy.html, terms.html template legal pages (placeholder text)
favicon.svg
assets/css/site.css      all styles
assets/js/products.js    EDIT THIS: brand details, categories, products, reviews
assets/js/ui.min.js      built from src/ui.js (page logic, cart, forms, GSAP)
assets/js/scene.min.js   built from src/scene.js (Three.js 3D)
src/ui.js                source: cards, product page, cart, forms, animations
src/scene.js             source: all 3D models and scenes
src/art.js               flat SVG drawings shown when WebGL is not available
backend/                 optional PHP + MySQL backend for enquiries and orders
```

## Editing the products
Open `assets/js/products.js`. It is plain JavaScript, so no rebuild is needed.
- `brand`: name, phone, email, WhatsApp number (digits with country code, such as
  `919812345678`), address, hours, Google Maps embed URL, social links, and `api`.
- `products`: each has `id`, `name`, `category`, `model`, `desc`, `ingredients`,
  `packs` and `tags`.
  - `price` inside each pack: a number in rupees, or `null` to show "Price on request".
  - `ingredients`: a string, or `null` to show "Ingredients to be added by the brand".
  - `tags`: `bestseller`, `featured`, `festive` decide which rows a product appears in.
  - `model`: which 3D piece to show. Available keys: `laddu`, `kalakand`, `halwa`,
    `kova`, `barfi`, `katli`, `mixture`, `spicy`, `chakli`, `biscuit`, `cookie`,
    `savoury`, `pickle`, `pickleRegional`, `pickleTrio`, `beverage`, `drink`,
    `chocolate`, `chocBox`, `frozen`, `samosa`.
- `reviews`: replace the sample reviews with real ones the business has permission to use.

Text in `index.html` marked as placeholder (the story, the "why choose us" cards
and the footer note) should be replaced with the brand's own words. Keep only
claims the business can back up.

## Rebuild the scripts (only after editing `src/`)
```
npm i three@0.187.0 gsap@3 esbuild
npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js
npx esbuild src/ui.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/ui.min.js
```

## How the 3D works
One fixed, transparent canvas draws every `[data-view]` slot with its own small
scene, so the page uses a single WebGL context. Product card pictures are rendered
once from the same 3D models when the page loads. Without WebGL each slot keeps a
flat SVG drawing and the site still works. Reduced-motion settings turn off idle
spin and parallax, and low-power phones get fewer particles.

Bootstrap is not used: the layout is a small custom CSS grid, which keeps the page
lighter. It can be added later without affecting the 3D.

## Deployment
**Static only (GitHub Pages, Netlify, any host):** upload the folder as it is
(skip `backend/` and `src/`). The cart sends orders on WhatsApp once
`brand.whatsapp` has a real number. The enquiry form shows a demo message.

**With the PHP backend (shared hosting with PHP 8 and MySQL):**
1. Create a MySQL database and user, then import the tables:
   `mysql -u USER -p DATABASE < backend/schema.sql`
2. Copy `backend/config.sample.php` to `backend/config.php` and fill in the
   database details, `allowed_origin` (your site address, such as
   `https://www.example.com`) and, if you want an email copy, `notify_email`.
3. Upload the whole folder. `backend/.htaccess` blocks direct access to
   everything in `backend/` except `api.php` (Apache 2.4). On Nginx, add an
   equivalent `deny` rule.
4. In `assets/js/products.js`, set `api: 'backend/api.php'`.
5. Serve the site over HTTPS. Test the enquiry form and a cart order.

The backend uses prepared statements, a session CSRF token, a same-origin check,
a honeypot field, input length limits and a simple rate limit. Orders are saved
as requests: the business confirms the price and delivery before taking payment.

## Before going live
- Replace every placeholder: brand name, logo, contact details, map, social links,
  story, "why choose us", reviews, privacy policy and terms.
- Add real prices, ingredients, allergens and any certifications only from the
  business's own records.
