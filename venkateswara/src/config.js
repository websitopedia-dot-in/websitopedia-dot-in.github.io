/*
 * Site settings. This is the file to edit when adding the Darshan image,
 * licensed photos, videos and audio recordings.
 *
 * Paths are relative to index.html. Leave src as null until you have a file
 * that you own or are licensed to use on this website.
 */
const P = 'assets/img/photos/';

export const CONFIG = {
  // TTD's official portal for darshan and seva bookings.
  officialUrl: 'https://ttdevasthanams.ap.gov.in',

  // The authentic Darshan photograph, supplied by the site administrator.
  // Put the file here (JPG or WebP, at least 1200 px tall) and set the path.
  // While it is null, a respectful empty frame is shown instead.
  // The image supplied in Dec 2026 is AI-made artwork, so darshanArt is true
  // and the page labels it as an artistic image. Set it to false only for an
  // authentic photograph.
  darshanImage: 'assets/img/photos/darshan.webp',
  darshanArt: true,
  darshanAlt: 'Artistic image of Lord Sri Venkateswara Swamy',

  // Gallery. cat: art | temple | festivals | video. key: caption id in i18n.js.
  // art: our own 3D renders. ai: AI-made images supplied by the administrator.
  // Both are labelled on the page as artistic images, not photographs.
  // thumb is the smaller file shown in the grid; src opens in the lightbox.
  gallery: [
    { cat: 'temple', key: 'g.c.darshan', src: P + 'darshan.webp', thumb: P + 'darshan-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.temple', src: P + 'temple-aerial.webp', thumb: P + 'temple-aerial-sm.webp', ai: true },
    { cat: 'art', key: 'g.c.sunrise', src: 'assets/img/gallery/art-sunrise.jpg', art: true },
    { cat: 'temple', key: 'g.c.vimana', src: P + 'golden-vimana.webp', thumb: P + 'golden-vimana-sm.webp', ai: true },
    { cat: 'festivals', key: 'g.c.brahma', src: P + 'brahmotsavam.webp', thumb: P + 'brahmotsavam-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.door', src: P + 'golden-door.webp', thumb: P + 'golden-door-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.mist', src: P + 'temple-mist.webp', thumb: P + 'temple-mist-sm.webp', ai: true },
    { cat: 'art', key: 'g.c.sunset', src: 'assets/img/gallery/art-sunset.jpg', art: true },
    { cat: 'festivals', key: 'g.c.flowers', src: P + 'flower-offering.webp', thumb: P + 'flower-offering-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.arch', src: P + 'stone-doorway.webp', thumb: P + 'stone-doorway-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.lamps', src: P + 'hall-of-lamps.webp', thumb: P + 'hall-of-lamps-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.sanctum', src: P + 'path-to-sanctum.webp', thumb: P + 'path-to-sanctum-sm.webp', ai: true },
    { cat: 'art', key: 'g.c.night', src: 'assets/img/gallery/art-night.jpg', art: true },
    { cat: 'festivals', key: 'g.c.laddu', src: P + 'laddu-prasadam.webp', thumb: P + 'laddu-prasadam-sm.webp', ai: true },
    { cat: 'festivals', key: 'g.c.music', src: P + 'veena-mridangam.webp', thumb: P + 'veena-mridangam-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.palm', src: P + 'palm-leaf.webp', thumb: P + 'palm-leaf-sm.webp', ai: true },
    { cat: 'temple', key: 'g.c.hills', src: P + 'tirumala-hills.webp', thumb: P + 'tirumala-hills-sm.webp', ai: true },
    { cat: 'video', key: 'g.c.video', src: null, type: 'video', poster: null },
  ],

  // Seva and festival photos (licensed only). Keys match the cards on the page.
  // The current ones are AI-made images and are labelled as artistic images.
  sevaArt: true,
  sevaPhotos: {
    supra: P + 'golden-door-sm.webp', thomala: P + 'flower-offering-sm.webp', archana: P + 'stone-doorway-sm.webp',
    kalyan: P + 'hall-of-lamps-sm.webp', brahma: P + 'brahmotsavam-sm.webp', vaikunta: P + 'path-to-sanctum-sm.webp', ratha: null,
  },

  // Section images (AI-made, labelled as artistic images on the page).
  sectionImages: {
    hills: P + 'tirumala-hills.webp',
    history: P + 'temple-aerial.webp',
    stotras: P + 'palm-leaf.webp',
    heroFallback: P + 'temple-mist.webp',
  },

  // Audio. Add a licensed recording for a track by setting src.
  audio: [
    { key: 'st.supra', src: null },
    { key: 'st.stotram', src: null },
    { key: 'st.ashtottaram', src: null },
    { key: 'st.govinda', src: null },
    { key: 'st.bhajans', src: null },
  ],
};
