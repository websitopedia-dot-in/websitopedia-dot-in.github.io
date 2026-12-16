/*
 * Madhurya (sample brand): editable site data.
 *
 * Everything here is placeholder content for a concept site. Before going live,
 * the business should replace the brand details, pack sizes, prices,
 * ingredients and reviews with its own real, checked information.
 *
 *  - price: null shows "Price on request". Set a number in rupees, for example 320.
 *  - ingredients: null shows "Ingredients to be added". Use a plain list of strings.
 *  - packs: the pack sizes below are samples only.
 *  - model: which 3D model (and fallback drawing) to show. See README.
 *  - tags: "bestseller", "featured", "festive" place a product in those rows.
 */
window.MADHURYA = {
  brand: {
    name: 'Madhurya',
    tagline: 'Sweets · Snacks · Foods',
    email: 'hello@madhurya.example',
    phone: '+91 00000 00000',
    // WhatsApp number in international form, digits only. Placeholder: orders open as a demo note.
    whatsapp: '910000000000',
    address: 'Store address, Area, City, State, PIN',
    hours: 'Every day, 9 am to 9 pm',
    // Paste a Google Maps embed link here (Share > Embed a map > copy the src).
    mapEmbed: '',
    social: { instagram: '#', facebook: '#', youtube: '#' },
    // Set to 'backend/api.php' after setting up the PHP backend (see README).
    api: ''
  },

  categories: [
    { id: 'sweets', name: 'Traditional Sweets' },
    { id: 'mixtures', name: 'Signature Mixtures' },
    { id: 'biscuits', name: 'Biscuits' },
    { id: 'pickles', name: 'Pickles' },
    { id: 'beverages', name: 'Beverages' },
    { id: 'chocolates', name: 'Chocolates' },
    { id: 'frozen', name: 'Frozen Foods' }
  ],

  products: [
    { id: 'ghee-laddu', name: 'Ghee Laddu', category: 'sweets', model: 'laddu', tags: ['bestseller', 'festive'],
      desc: 'Round, golden laddus bound with ghee. A classic for festivals, pujas and gifting.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }, { size: '1 kg', price: null }] },
    { id: 'kalakand', name: 'Kalakand', category: 'sweets', model: 'kalakand', tags: ['bestseller', 'featured'],
      desc: 'A soft milk sweet with a moist, grainy texture, cut in squares and topped with pistachio.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }] },
    { id: 'halwa', name: 'Halwa', category: 'sweets', model: 'halwa', tags: ['featured'],
      desc: 'Rich, slow-cooked halwa finished with nuts. Served warm or at room temperature.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }] },
    { id: 'kova', name: 'Kova', category: 'sweets', model: 'kova', tags: ['festive'],
      desc: 'Milk reduced slowly until thick and sweet, shaped into soft rounds.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }] },
    { id: 'barfi', name: 'Barfi', category: 'sweets', model: 'barfi', tags: ['festive'],
      desc: 'Layered barfi squares in classic flavours, a staple of sweet boxes.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }, { size: '1 kg', price: null }] },
    { id: 'kaju-barfi', name: 'Kaju Barfi', category: 'sweets', model: 'katli', tags: ['bestseller', 'festive', 'featured'],
      desc: 'Thin diamonds of cashew barfi, also known as kaju katli.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }, { size: '1 kg', price: null }] },

    { id: 'traditional-mixture', name: 'Traditional Mixture', category: 'mixtures', model: 'mixture', tags: ['bestseller'],
      desc: 'A savoury mix of sev, boondi, peanuts and curry leaves for tea time.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '500 g', price: null }] },
    { id: 'spicy-mixture', name: 'Spicy Mixture', category: 'mixtures', model: 'spicy', tags: ['featured'],
      desc: 'The same crunchy mix with more chilli, for those who like the heat.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '500 g', price: null }] },
    { id: 'crunchy-snacks', name: 'Crunchy Snack Varieties', category: 'mixtures', model: 'chakli', tags: [],
      desc: 'Chakli spirals and other crunchy savouries to keep in the snack tin.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '500 g', price: null }] },

    { id: 'traditional-biscuits', name: 'Traditional Biscuits', category: 'biscuits', model: 'biscuit', tags: ['bestseller'],
      desc: 'Round, crumbly bakery biscuits that go best with a cup of chai.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '400 g', price: null }] },
    { id: 'premium-cookies', name: 'Premium Cookies', category: 'biscuits', model: 'cookie', tags: ['featured', 'festive'],
      desc: 'Butter cookies in a flower shape, packed for gifting.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '400 g', price: null }] },
    { id: 'sweet-savoury-biscuits', name: 'Sweet and Savoury Biscuits', category: 'biscuits', model: 'savoury', tags: [],
      desc: 'Light, crisp biscuits in sweet and salted varieties.',
      ingredients: null, packs: [{ size: '200 g', price: null }, { size: '400 g', price: null }] },

    { id: 'traditional-pickles', name: 'Traditional Pickles', category: 'pickles', model: 'pickle', tags: ['bestseller'],
      desc: 'Home-style Indian pickles in oil and spices, in a glass jar.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }] },
    { id: 'regional-pickles', name: 'Regional Pickle Varieties', category: 'pickles', model: 'pickleRegional', tags: [],
      desc: 'Pickles from different regions of India, each with its own spice blend.',
      ingredients: null, packs: [{ size: '250 g', price: null }, { size: '500 g', price: null }] },
    { id: 'pickle-collection', name: 'Premium Pickle Collection', category: 'pickles', model: 'pickleTrio', tags: ['festive'],
      desc: 'A set of small jars to try several pickles, or to give as a gift.',
      ingredients: null, packs: [{ size: 'Set of 3', price: null }] },

    { id: 'traditional-beverages', name: 'Traditional Beverages', category: 'beverages', model: 'beverage', tags: ['featured'],
      desc: 'Traditional Indian drinks, bottled and ready to serve chilled.',
      ingredients: null, packs: [{ size: '200 ml', price: null }, { size: '1 litre', price: null }] },
    { id: 'refreshing-drinks', name: 'Refreshing Drinks', category: 'beverages', model: 'drink', tags: [],
      desc: 'Cool sherbets and refreshing drinks for summer days.',
      ingredients: null, packs: [{ size: '200 ml', price: null }, { size: '750 ml', price: null }] },

    { id: 'premium-chocolates', name: 'Premium Chocolates', category: 'chocolates', model: 'chocolate', tags: ['featured'],
      desc: 'Smooth chocolate bars, wrapped in foil and sleeved for gifting.',
      ingredients: null, packs: [{ size: '1 bar', price: null }, { size: 'Pack of 4', price: null }] },
    { id: 'chocolate-collections', name: 'Chocolate Collections', category: 'chocolates', model: 'chocBox', tags: ['festive', 'bestseller'],
      desc: 'Boxes of assorted chocolates, made for festivals and celebrations.',
      ingredients: null, packs: [{ size: 'Box of 9', price: null }, { size: 'Box of 16', price: null }] },

    { id: 'frozen-traditional', name: 'Frozen Traditional Foods', category: 'frozen', model: 'frozen', tags: [],
      desc: 'Traditional dishes, frozen so you can heat and serve them at home.',
      ingredients: null, packs: [{ size: '500 g', price: null }] },
    { id: 'ready-to-cook', name: 'Ready-to-Cook Products', category: 'frozen', model: 'samosa', tags: ['featured'],
      desc: 'Snacks such as samosas, ready to fry or bake straight from the freezer.',
      ingredients: null, packs: [{ size: '12 pieces', price: null }, { size: '24 pieces', price: null }] }
  ],

  // Sample reviews only. Replace with real customer reviews, with their permission.
  reviews: [
    { name: 'Customer name', place: 'City', product: 'Ghee Laddu', stars: 5, text: 'Sample review. A real customer review about the taste, freshness or packing goes here.' },
    { name: 'Customer name', place: 'City', product: 'Traditional Mixture', stars: 5, text: 'Sample review. Replace this with words from a real customer, and their name if they agree.' },
    { name: 'Customer name', place: 'City', product: 'Festive gift box', stars: 4, text: 'Sample review. Reviews from a Google Business Profile can be copied here with permission.' }
  ]
};
