
/* ---------- fire, coals and steam ---------- */

const clock = { value: 0 };
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3+7.)*.15;}';

// One tongue of flame on a card. k is its height and strength, 0 to 1.
function flame(w, h, seed, blue = 0) {
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true,
    uniforms: { t: clock, k: { value: 1 }, seed: { value: seed }, blue: { value: blue } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,k,seed,blue;${NOISE}
    void main(){float y=u.y/max(.05,k);float sway=(fb(vec2(y*1.4-t*1.5,seed*3.))-.5)*.7*y;float x=(u.x-.5+sway)*2.;
    float w=pow(max(0.,1.-y),.75)*(.45+.55*smoothstep(0.,.25,y));
    float q=1.-abs(x)/max(.03,w)+(fb(vec2(u.x*4.+seed*7.,y*2.2-t*2.6))-.5)*1.5*(.25+y)-y*.25;
    float a=smoothstep(.02,.3,q)*smoothstep(1.,.8,y)*smoothstep(0.,.06,u.y);
    vec3 c=mix(vec3(.84,.13,.02),vec3(1.,.45,.05),smoothstep(.05,.45,q));c=mix(c,vec3(1.,.84,.33),smoothstep(.45,1.05,q));
    c=mix(c,vec3(.22,.46,1.),smoothstep(blue+.02,blue-.1,y));
    gl_FragColor=vec4(c*a,a*.9);}`,
  });
  const g = new PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new Mesh(g, mat); m.renderOrder = 4; m.userData.k = (v) => { mat.uniforms.k.value = v; m.visible = v > 0.04; };
  return m;
}

// A ring of small blue gas flames.
let jetGeo;
function gasRing(r, n = 26, rows = 2) {
  if (!jetGeo) {
    jetGeo = new ConeGeometry(0.038, 0.2, 8, 4, true); jetGeo.translate(0, 0.1, 0);
    const p = jetGeo.attributes.position, c = new Float32Array(p.count * 3), a = col('#1238ff'), b = col('#8fd2ff'), q = new Color();
    for (let i = 0; i < p.count; i++) { q.lerpColors(a, b, Math.pow(p.getY(i) / 0.2, 0.8)); c.set([q.r, q.g, q.b], i * 3); }
    jetGeo.setAttribute('color', new BufferAttribute(c, 3));
  }
  const list = []; for (let k = 0; k < rows; k++) { const nn = k ? Math.round(n * 0.6) : n, rr = k ? r * 0.58 : r; for (let i = 0; i < nn; i++) { const a = i / nn * 6.283; list.push({ p: [Math.cos(a) * rr, 0, Math.sin(a) * rr], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], s: [1, 0.8 + hash2(i, k) * 0.45, 1] }); } }
  const m = inst(jetGeo, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false }), list, false);
  m.receiveShadow = false; m.renderOrder = 3; return m;
}

// A bed of coals; it breathes when tick() is called.
function coalBed(n, w, d, R) {
  const mat = std('#ffffff', 0.9, 0, { emissive: '#ff4a10', emissiveIntensity: 0.9 });
  const list = []; for (let i = 0; i < n; i++) { const u = R(); list.push({ p: [(R() - 0.5) * w, R() * 0.05, (R() - 0.5) * d], s: [0.07 + R() * 0.05, 0.05 + R() * 0.04, 0.06 + R() * 0.05], r: [R() * 3, R() * 3, 0], c: u < 0.35 ? '#2b2020' : u < 0.7 ? '#a8a09a' : '#ff8a3c' }); }
  // grey ash on top, fire showing in between
  const under = new Mesh(new PlaneGeometry(w * 1.02, d * 1.03), new MeshBasicMaterial({ color: '#d8430c', toneMapped: false })); under.rotation.x = -Math.PI / 2; under.position.y = 0.012;
  const g = new Group(), ash = inst(blobGeo(1, 0.6, 3, 0.7), std('#ffffff', 0.95, 0, { emissive: '#ff3a08', emissiveIntensity: 0.28 }), list); g.add(under, ash);
  return { g, tick: (t) => { ash.material.emissiveIntensity = 0.26 + 0.1 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 5.1); under.material.color.setRGB(0.72, 0.1 + 0.03 * Math.sin(t * 2.3), 0.01); } };
}

let steamTex;
function steam(n, w, op = 0.28, tall = 1.7) {
  steamTex ||= tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const g = new Group(), sp = Array.from({ length: n }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 5; g.add(s); return s; });
  return { g, tick(t, still, k = 1) { sp.forEach((s, i) => { const u = still ? (i + 0.5) / n : (t * 0.26 + i / n) % 1; s.position.set((hash2(i, 1) - 0.5) * w * 1.6 + Math.sin(t * 0.8 + i) * 0.08 * w, u * w * tall, (hash2(i, 2) - 0.5) * w * 0.5); s.scale.setScalar(w * (0.4 + u * 0.9)); s.material.opacity = Math.sin(u * Math.PI) * op * k; }); } };
}
