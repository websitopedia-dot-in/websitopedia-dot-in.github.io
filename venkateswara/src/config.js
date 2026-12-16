/*
 * Site settings. This is the file to edit when adding the Darshan image,
 * licensed photos, videos and audio recordings.
 *
 * Paths are relative to index.html. Leave src as null until you have a file
 * that you own or are licensed to use on this website.
 */
export const CONFIG = {
  // TTD's official portal for darshan and seva bookings.
  officialUrl: 'https://ttdevasthanams.ap.gov.in',

  // The authentic Darshan photograph, supplied by the site administrator.
  // Put the file here (JPG or WebP, at least 1200 px tall) and set the path.
  // While it is null, a respectful empty frame is shown instead.
  darshanImage: null, // e.g. 'assets/img/darshan/sri-venkateswara.jpg'
  darshanAlt: 'Darshan of Lord Sri Venkateswara Swamy',

  // Gallery. cat: art | temple | festivals | video. key: caption id in i18n.js.
  // art items are our own 3D renders and say so in their caption.
  gallery: [
    { cat: 'temple', key: 'g.c.darshan', src: null },
    { cat: 'art', key: 'g.c.sunrise', src: 'assets/img/gallery/art-sunrise.jpg', art: true },
    { cat: 'temple', key: 'g.c.temple', src: null },
    { cat: 'festivals', key: 'g.c.brahma', src: null },
    { cat: 'art', key: 'g.c.sunset', src: 'assets/img/gallery/art-sunset.jpg', art: true },
    { cat: 'temple', key: 'g.c.arch', src: null },
    { cat: 'festivals', key: 'g.c.garuda', src: null },
    { cat: 'art', key: 'g.c.night', src: 'assets/img/gallery/art-night.jpg', art: true },
    { cat: 'temple', key: 'g.c.hills', src: null },
    { cat: 'festivals', key: 'g.c.teppa', src: null },
    { cat: 'video', key: 'g.c.video', src: null, type: 'video', poster: null },
  ],

  // Seva and festival photos (licensed only). Keys match the cards on the page.
  sevaPhotos: { supra: null, thomala: null, archana: null, kalyan: null, brahma: null, vaikunta: null, ratha: null },

  // Audio. Add a licensed recording for a track by setting src.
  audio: [
    { key: 'st.supra', src: null },
    { key: 'st.stotram', src: null },
    { key: 'st.ashtottaram', src: null },
    { key: 'st.govinda', src: null },
    { key: 'st.bhajans', src: null },
  ],
};
