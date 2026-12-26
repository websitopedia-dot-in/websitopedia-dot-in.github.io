/*
 * Rua (sample brand): a rice company standing on one still waterline (Three.js r187).
 *
 * The canvas fills the screen and stays there. A waterline crosses it from edge to edge. What
 * stands above the line is the field now; what hangs below it, in the water, is not a true
 * reflection but what the field will become. Both halves are real 3D scenes: the lower one is
 * built upright and turned upside down, drawn to a texture, then seen through moving water.
 * Scrolling (or dragging sideways) slides everything along the line; the turn button rolls the
 * whole world over, so the harvest stands on top.
 *
 * ui.js owns the state (window.RUA) and says "rua" on document when it changes.
 *   step(dt)       : moves the page and the words; P is where the page is, y the line in pixels
 *   up, down, ox, w: how much room the words leave above and below the line, stop by stop
 *   state          : land, day, form, dish, rice, tonnes, flip
 *   colours(id)    : sky and water colours of a stop
 * This file only listens and draws. Everything is built in code: no images or models.
 *
 * Fallbacks: without WebGL a flat drawing follows the same state (ui.js). Reduced motion jumps
 * to the end of every change. Low-power phones (or ?lite) get fewer plants, ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, InstancedMesh, InstancedBufferGeometry, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, LatheGeometry, CylinderGeometry, CircleGeometry, IcosahedronGeometry, LineSegments, Sprite, SpriteMaterial, CanvasTexture,
  Vector2, Vector3, Vector4, Plane, Color, MathUtils, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, BackSide, DoubleSide, PMREMGenerator, HalfFloatType, SRGBColorSpace,
  DirectionalLight, HemisphereLight,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement, O = window.RUA, S = O?.state;
const canvas = document.getElementById('gl'), stage = document.getElementById('stage');
const rmq = matchMedia('(prefers-reduced-motion: reduce)'); let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = ((navigator.hardwareConcurrency || 8) <= 4 && coarse) || (navigator.deviceMemory || 8) <= 3 || /[?&]lite\b/.test(location.search);
const Q = (weak, phone, desk) => (low ? weak : coarse ? phone : desk); // how much to draw

const { lerp, clamp } = MathUtils, PI = Math.PI, TAU = PI * 2;
const V = (x, y, z) => new Vector3(x, y, z), col = (c) => new Color(c), tmp = new Object3D();
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (color, rough = 0.8, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
// small seeded random, so the field looks the same on every visit
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), a), lerp(h(0, 1, 0), h(1, 1, 0), a), b), lerp(lerp(h(0, 0, 1), h(1, 0, 1), a), lerp(h(0, 1, 1), h(1, 1, 1), a), b), c);
}
/* a number that moves towards its target; reduced motion jumps */
const eased = [];
function ease(v, k = 5) { const o = { v, to: v, k }; eased.push(o); return o; }
function runEased(dt) {
  let busy = false;
  for (const o of eased) { if (o.v === o.to) continue; busy = true; if (reduce || O.jump) { o.v = o.to; continue; } o.v += (o.to - o.v) * (1 - Math.exp(-dt * o.k)); if (Math.abs(o.to - o.v) < 0.0008) o.v = o.to; }
  return busy;
}
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
const paint = (g, c, f) => { // one colour, or f(x,y,z) -> brightness or a colour, as vertex colours
  const n = g.attributes.position.count, a = new Float32Array(n * 3), q = g.attributes.position, k = col(c), w = new Color();
  for (let i = 0; i < n; i++) { const m = f ? f(q.getX(i), q.getY(i), q.getZ(i)) : 1; w.copy(k); if (typeof m === 'number') w.multiplyScalar(m); else w.copy(m); a[i * 3] = w.r; a[i * 3 + 1] = w.g; a[i * 3 + 2] = w.b; } g.setAttribute('color', new BufferAttribute(a, 3)); return g;
};
const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
const set = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); return tmp.matrix; };
const at = (g, ...a) => g.applyMatrix4(set(...a));
const warp = (g, f) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = f(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
const put = (im, i, ...a) => im.setMatrixAt(i, set(...a));
const many = (g, m, n, parent) => { const o = new InstancedMesh(g, m, n); o.frustumCulled = false; parent.add(o); return o; };
/* ---------- sky and water: one picture over the whole screen, split at the line ---------- */
const RINGS = 7;
const backU = {
  tB: { value: null }, uRes: { value: new Vector2(1, 1) }, uLine: { value: 0 }, uPx: { value: 200 }, uRoll: { value: 0 }, uT: { value: 0 }, uX: { value: 0 },
  uS0: { value: col('#fff') }, uS1: { value: col('#fff') }, uW0: { value: col('#fff') }, uW1: { value: col('#fff') },
  uRain: { value: 0 }, uNight: { value: 0 }, uSun: { value: new Vector4(0, 0.4, 0, 0) }, uSunC: { value: col('#fff') }, uCalm: { value: 1 }, uSame: { value: 0 }, uMoon: { value: 0 },
  uR: { value: Array.from({ length: RINGS }, () => new Vector4(0, -9, 99, 0)) },
};
const backMat = new ShaderMaterial({ uniforms: backU, depthTest: false, depthWrite: false,
  vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
  uniform sampler2D tB; uniform vec2 uRes; uniform float uLine,uPx,uRoll,uT,uX,uRain,uNight,uCalm,uSame,uMoon; uniform vec3 uS0,uS1,uW0,uW1,uSunC; uniform vec4 uSun; uniform vec4 uR[${RINGS}];
  float h1(float n){return fract(sin(n*12.9898)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  // low rounded hills with forest on them, in three rows
  float ridge(float x,float k){return n1(x*.55+k*31.)*.62+n1(x*1.5+k*17.)*.26+n1(x*13.+k*7.)*.016+n1(x*31.+k*3.)*.008;}
  vec3 land(vec3 c,vec3 far,vec3 near,vec2 q,float px){
    for(int i=0;i<3;i++){float k=float(i),t=(k+1.)/3.; float h=(.62-.17*k)*ridge(q.x*(.55+.25*k)+uX*(.05+.05*k),k)-.02; vec3 g=mix(c,near,.13+.2*t); g=mix(g,far,.35*smoothstep(h,0.,q.y)); c=mix(c,g,smoothstep(px,-px,q.y-h));} return c; }
  void main(){
    vec2 q=(gl_FragCoord.xy-vec2(uRes.x*.5,uRes.y-uLine))/uPx; float cr=cos(uRoll),sr=sin(uRoll); q=vec2(cr*q.x+sr*q.y,-sr*q.x+cr*q.y); float px=1./uPx,H=uRes.y/uPx*.5; vec3 c;
    if(q.y>0.){
      float t=pow(clamp(q.y/H,0.,1.),.7); c=mix(uS1,uS0,t);
      if(uSun.w>0.){float d=length(q-uSun.xy); c+=uSunC*uSun.w*(.55*exp(-d*d*2.2)+.35*exp(-d*.9)); c=mix(c,uSunC*1.15,uSun.z*smoothstep(.21,.205,d));}
      if(uNight>0.){vec2 g=q*9.+vec2(uX*.35,0.),i=floor(g); float s=h2(i); vec2 o=vec2(h2(i+3.),h2(i+7.))*.7+.15; float d=length(fract(g)-o); c+=uNight*step(.72,s)*smoothstep(.055*(s-.5)*2.,0.,d)*(.6+.4*sin(uT*1.4+s*60.))*smoothstep(.1,.6,q.y); 
        vec2 m=q-uSun.xy; float d2=length(m),cut=length(m-vec2(.085,.05)); c=mix(c,vec3(1.,.95,.8),uMoon*smoothstep(.2,.194,d2)*smoothstep(.19,.2,cut));}
      c=land(c,uS1,uS0*.34+vec3(.0,.02,.02),q,px*1.4);
      c=mix(c,uS1,.55*smoothstep(.1,0.,q.y)*(1.-uSame));
    } else {
      float y=-q.y, dep=clamp(y/H,0.,1.), per=1./(y+.07);
      // the surface: long slow swell, finer towards us, then the rings
      vec2 w=vec2(q.x*per,per*2.3); float a=n2(w*vec2(1.1,2.2)+vec2(uT*.22,-uT*.35)),b=n2(w*vec2(2.6,5.)-vec2(uT*.3,uT*.5)); vec2 off=vec2(a-.5,b-.5)*vec2(.05,.075)*(.25+dep*1.1)*uCalm; float gl=0.;
      for(int i=0;i<${RINGS};i++){vec4 r=uR[i]; if(r.z>5.)continue; float s=.5+max(-r.y,0.)*.9; vec2 d=(q-r.xy)*vec2(1.,3.1)/s; float l=length(d)+1e-4,e=l-r.z*.62; float k=r.w*exp(-e*e*26.)*exp(-r.z*1.1); float wv=cos(e*26.); off+=d/l*vec2(1.,.32)*wv*k*.085*s; gl+=max(wv,0.)*k*.8;}
      if(uRain>.01){for(int j=0;j<2;j++){float fj=float(j); vec2 g=vec2(q.x*per*1.6,log(y+.05)*2.4)*(1.7+fj*.8)+fj*5.3; vec2 i=floor(g); float s=h2(i+fj*9.),tt=fract(uT*(.55+.5*s)+s*7.); vec2 d=fract(g)-.5-(vec2(h2(i+2.),h2(i+5.))-.5)*.4; d.y*=1.5; float l=length(d)+1e-4,e=l-tt*.36; float k=uRain*exp(-e*e*1500.)*(1.-tt)*(1.-tt)*step(.55,s); off+=d/l*k*.03*(.3+dep); gl+=k*.42;}}
      float mir=y+off.y; c=mix(uW0,uW1,pow(clamp(mir/H,0.,1.),.75)); 
      c=land(c,uW0,uW1*.3,vec2(q.x+off.x,max(mir,0.)*1.15),px*2.);
      vec2 o=vec2(cr*off.x-sr*off.y,sr*off.x+cr*off.y)*uPx/uRes; vec2 uv=gl_FragCoord.xy/uRes+o; vec4 r=texture2D(tB,uv);
      c=c*(1.-r.a)+mix(r.rgb,c*r.a,.07+.12*dep);
      c+=gl*mix(uW0,vec3(1.),.45)*.5; c=mix(c,uW0*1.1,(1.-uSame)*.5*exp(-y*38.));
      // light lying on the water under the bright part of the sky, broken into short bright strokes
      float px1=q.x-uSun.x,str=n2(vec2(q.x*per*1.1+uT*.12,log(y+.03)*17.-uT*.25)); str=smoothstep(.66,.86,str*.66+.42*n2(vec2(q.x*per*4.,log(y+.03)*40.+uT*.4))); c+=mix(uW0,vec3(1.),.55)*str*(.36*exp(-px1*px1*2.6)+.07)*(1.-.45*dep)*(1.-uSame*.7)*smoothstep(0.,.05,y);
    }
    gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-.5)/255.,1.);
    #include <colorspace_fragment>
  }` });
let ringAt = 0;
function ring(x, y, k = 1) { const r = backU.uR.value[ringAt++ % RINGS]; r.set(x, y, 0, k); }
/* ---------- rice: every blade and grain is bent and coloured on the graphics card, from the age of the crop ---------- */
const BEND = `
  // how far along and up a stem of length L reaches at s, when it leaves at angle a and bends by k
  vec2 arc(float L,float a,float k,float s){ k=abs(k)<.02?.02:k; float t=a+k*s; return L/k*vec2(cos(a)-cos(t),sin(t)-sin(a)); }
  uniform float uAge,uT,uWind,uCut,uTall,uFat; varying vec3 vN,vC,vP; varying float vS;
  float grow(float a){ return mix(.3,1.,smoothstep(.12,.74,a)); }
  float sway(float x,float z,float s){ return uWind*(sin(uT*1.15+x*1.3+z*.7+s*6.)*.5+sin(uT*2.1+x*2.7+s*11.)*.22); }`;
const LIT = `
  uniform vec3 uSunD,uSunC,uSkyC,uGndC; uniform float uFade; uniform vec3 uFadeC; varying vec3 vN,vC,vP; varying float vS;
  vec3 lit(vec3 c,vec3 n,float thin){ vec3 v=normalize(cameraPosition-vP); if(dot(n,v)<0.)n=-n; float d=dot(n,uSunD); vec3 l=mix(uGndC,uSkyC,.5+.5*n.y*sign(uSunD.y))+uSunC*(max(d*.72+.28,0.)+thin*max(-d,0.)*.75); return mix(c*l,uFadeC,uFade); }`;
const lightU = () => ({ uSunD: { value: V(0, 1, 0) }, uSunC: { value: col('#fff') }, uSkyC: { value: col('#fff') }, uGndC: { value: col('#fff') } });
let grainGeo;
function sow(spots, { stems = 8, grains = 46, seed = 1, leaves = 3 } = {}) { // the numbers behind a crop; several crops can share them
  const R = rng(seed), A = [], B = [], C = [], D = [], ga = [], gb = [], gc = []; grainGeo ||= warp(new SphereGeometry(1, 6, 5), (x, y, z) => [x * 0.42 * (1 - 0.25 * y), y, z * 0.32 * (1 - 0.2 * y)]);
  for (const [x, z, f = 1] of spots) for (let i = 0; i < stems; i++) {
    const az = i * 2.4 + R() * 0.8, lean = 0.05 + 0.2 * Math.sqrt(i / stems) + R() * 0.06, curve = 0.12 + R() * 0.2, len = (0.86 + R() * 0.2) * f, birth = i < 2 ? 0 : 0.17 + 0.3 * (i / stems) * (0.7 + R() * 0.6), px = x + Math.cos(az) * 0.03, pz = z + Math.sin(az) * 0.03;
    A.push(px, pz, az, lean); B.push(curve, len, birth, 0); C.push(0, 0, 0, 0); D.push(0, 0.011, R(), R()); // the stem
    for (let j = 0; j < leaves; j++) { A.push(px, pz, az, lean); B.push(curve, len, birth, 1); C.push(0.1 + j * 0.24 + R() * 0.08, az + j * 2.6 + R() * 1.2, 0.2 + R() * 0.25, 0.7 + R() * 1.3 - j * 0.12); D.push((0.5 + R() * 0.2) * (j === leaves - 1 ? 0.8 : 1), 0.021 + R() * 0.007, R(), R()); }
    A.push(px, pz, az, lean); B.push(curve, len, birth, 2); C.push(0, 0, 0, 0); D.push(0, 0.006, R(), R()); // the stalk of the ear
    const n = Math.round(grains * (0.8 + R() * 0.4)); for (let k = 0; k < n; k++) { const u = (k + R()) / n; ga.push(px, pz, az, lean); gb.push(curve, len, birth, 0.12 + u * 0.88); gc.push(k * 2.4 + R(), (0.012 + 0.052 * Math.sin(Math.min(1, u * 1.15 + 0.1) * PI)) * (0.35 + R() * 0.75), 0.9 + R() * 0.25, R()); }
  }
  const strip = new PlaneGeometry(1, 1, 1, 9).translate(0, 0.5, 0), inst = (g, o) => { const q = new InstancedBufferGeometry(); q.index = g.index; for (const k of ['position', 'normal']) q.setAttribute(k, g.attributes[k]); for (const [k, a] of Object.entries(o)) q.setAttribute(k, new InstancedBufferAttribute(new Float32Array(a), 4)); q.instanceCount = Object.values(o)[0].length / 4; return q; };
  return { blades: inst(strip, { iA: A, iB: B, iC: C, iD: D }), grains: inst(grainGeo, { iA: ga, iB: gb, iC: gc }) };
}
function crop(seeds, light, parent, { husk = '#e3a62f', age = 1, wind = 1 } = {}) {
  const u = { ...light, uAge: { value: age }, uT: backU.uT, uWind: { value: wind }, uCut: { value: 0 }, uTall: { value: 1 }, uHusk: { value: col(husk) }, uFade: { value: 0 }, uFadeC: { value: col('#fff') }, uFat: { value: 1 } }, g = new Group();
  const blade = new ShaderMaterial({ uniforms: u, side: DoubleSide, vertexShader: `attribute vec4 iA,iB,iC,iD; ${BEND}
    void main(){ float s=uv0(); float a=uAge,gr=grow(a)*iB.y*uTall, up=smoothstep(iB.z,iB.z+.16,a+.001), fill=smoothstep(.72,1.,a), kind=iB.w; float w=sway(iA.x,iA.y,iD.w); float lean=iA.w*(1.+.5*fill)+w*.05, k=iB.x*(.5+1.1*fill)+w*.09; vec2 r; vec2 dir=vec2(cos(iA.z),sin(iA.z)); vec3 p; float th; float wd=iD.y;
      float cutS=mix(1.,.2+.06*iD.z,uCut);
      if(kind<.5){ float L=gr*.8*up; r=arc(L,lean,k,s*cutS); p=vec3(iA.x+dir.x*r.x,r.y,iA.y+dir.y*r.x); th=lean+k*s*cutS; }
      else if(kind<1.5){ float L=gr*.8*up; r=arc(L,lean,k,iC.x); p=vec3(iA.x+dir.x*r.x,r.y,iA.y+dir.y*r.x); float on=smoothstep(iC.x*.55,iC.x*.55+.2,a-iB.z*.5+.12)*up*(1.-uCut); float LL=iD.x*iB.y*uTall*mix(.62,1.,smoothstep(.15,.6,a))*on; float kk=iC.w*(.55+.75*fill)+w*.22; dir=vec2(cos(iC.y),sin(iC.y)); r=arc(LL,iC.z,kk,s); p+=vec3(dir.x*r.x,r.y,dir.y*r.x); th=iC.z+kk*s; wd*=on*mix(.6,1.,smoothstep(.15,.5,a))*pow(sin(clamp(s*.9+.1,0.,1.)*3.1416),.6)*1.25*(1.-s*.35); }
      else { float L=gr*.8; r=arc(L,lean,k,1.); p=vec3(iA.x+dir.x*r.x,r.y,iA.y+dir.y*r.x); float e=smoothstep(.6,.74,a)*(1.-uCut); float kk=mix(.5,2.3,fill)+w*.12; vec2 q=arc(.34*iB.y*uTall*e,lean+k,kk,s); p+=vec3(dir.x*q.x,q.y,dir.y*q.x); th=lean+k+kk*s; wd*=e; }
      vec3 side=vec3(-dir.y,0.,dir.x); vec3 view=normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz); side=normalize(mix(side,vec3(1.,0.,0.),kind<.5||kind>1.5?1.:.45)); p+=side*position.x*wd*(uFat);
      vec3 n=normalize(vec3(dir.x*cos(th),-sin(th),dir.y*cos(th))*-1.+side*position.x*.9);
      float ripe=smoothstep(.76+.12*iD.z,.98,a+.06*(1.-iC.x)*step(.5,kind)); vec3 g0=mix(vec3(.30,.56,.10),vec3(.45,.68,.14),iD.z), g1=mix(vec3(.10,.30,.045),vec3(.19,.42,.07),iD.z), y=mix(vec3(.72,.46,.10),vec3(.90,.66,.22),iD.z); vec3 c=mix(g0,g1,smoothstep(.2,.55,a)); c=mix(c,y,ripe*(kind<.5?.8:1.)); c*=mix(.55,1.18,smoothstep(0.,.55,p.y/max(gr,.05))); 
      vC=c; vS=kind<.5?.15:.9; vec4 wp=modelMatrix*vec4(p,1.); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*wp; }`.replace('uv0()', 'position.y'),
    fragmentShader: `${LIT} void main(){ gl_FragColor=vec4(lit(vC,normalize(vN),vS),1.);\n#include <colorspace_fragment>\n}` });
  const grain = new ShaderMaterial({ uniforms: u, vertexShader: `attribute vec4 iA,iB,iC; uniform vec3 uHusk; ${BEND}
    void main(){ float a=uAge,gr=grow(a)*iB.y*uTall,fill=smoothstep(.72,1.,a),e=smoothstep(.62+iB.w*-.04,.74,a)*(1.-uCut); float w=sway(iA.x,iA.y,iC.w); float lean=iA.w*(1.+.5*fill)+w*.05,k=iB.x*(.5+1.1*fill)+w*.09; vec2 dir=vec2(cos(iA.z),sin(iA.z)); vec2 r=arc(gr*.8,lean,k,1.); vec3 p=vec3(iA.x+dir.x*r.x,r.y,iA.y+dir.y*r.x); float kk=mix(.5,2.3,fill)+w*.12; float u=iB.w; vec2 q=arc(.34*iB.y*uTall*e,lean+k,kk,u); p+=vec3(dir.x*q.x,q.y,dir.y*q.x); float th=lean+k+kk*u;
      vec3 t=vec3(dir.x*sin(th),cos(th),dir.y*sin(th)),side=vec3(-dir.y,0.,dir.x),nn=cross(t,side); float rad=iC.y*mix(.4,1.,fill); vec3 o=(cos(iC.x)*side+sin(iC.x)*nn)*rad; p+=o; p.y-=rad*.9*fill;
      vec3 ax=normalize(t+o/max(rad,.001)*.35+vec3(0.,-.5*fill,0.)); vec3 bx=normalize(cross(ax,vec3(.31,.2,.93))),cx=cross(ax,bx); float sz=.0168*iC.z*e*uFatG(); float fat=mix(.55,1.,fill); vec3 l=position*sz; p+=bx*l.x*fat+ax*l.y+cx*l.z*fat;
      vec3 n=bx*normal.x+ax*normal.y+cx*normal.z; float ripe=smoothstep(.78,.97,a+.05*iC.w); vec3 c=mix(vec3(.42,.58,.16),uHusk*mix(.78,1.18,iC.w),ripe); vC=c*mix(.8,1.12,position.y*.5+.5); vS=.25; vec4 wp=modelMatrix*vec4(p,1.); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*wp; }`.replace('uFatG()', Q('1.45', '1.3', '1.12')),
    fragmentShader: `${LIT} void main(){ gl_FragColor=vec4(lit(vC,normalize(vN),vS),1.);\n#include <colorspace_fragment>\n}` });
  const b = new Mesh(seeds.blades, blade), k = new Mesh(seeds.grains, grain); b.frustumCulled = k.frustumCulled = false; g.add(b, k); parent.add(g); g.u = u; g.grains = k; k.visible = age > 0.6;
  g.age = (a) => { u.uAge.value = a; k.visible = a > 0.6 && !u.uCut.value; }; return g;
}
const rows = (nx, nz, dx, dz, seed, skew = 0) => { const R = rng(seed), o = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) o.push([(i - (nx - 1) / 2) * dx + (j % 2) * dx * skew + (R() - 0.5) * dx * 0.22, -((j) - (nz - 1) / 2) * dz + (R() - 0.5) * dz * 0.2, 0.94 + R() * 0.12]); return o; };
/* ---------- the seven stops. Each has a picture above the line (a) and one in the water (b, built upright) ---------- */
/* up, down: [half width, height] of each picture, so it can be fitted into the room the words leave. pair: both the same size. */
const RED = '#a8431f';
function stopField(LA, LB) {
  const a = new Group(), b = new Group(), seeds = sow(rows(Q(5, 5, 6), Q(2, 3, 4), 0.36, 0.42, 5, 0.5), { stems: Q(6, 7, 8), grains: Q(40, 52, 72), seed: 3 });
  const up = crop(seeds, LA, a, { age: 0.2 }), down = crop(seeds, LB, b, { age: 1 }); return { a, b, pair: true, up: [Q(0.66, 0.66, 1.28), 0.5], down: [Q(0.66, 0.66, 1.28), 1.08], crops: [up, down], seeds };
}
function stopDays(LA, LB, first) {
  const a = new Group(), b = new Group(), up = crop(first.seeds, LA, a, { age: 0.2 }), down = crop(first.seeds, LB, b, { age: 1 }), age = ease(23 / 120, 9);
  return { a, b, pair: true, up: [first.up[0], 1.08], down: first.down, crops: [up, down], apply() { age.to = S.day / 120; }, tick() { up.age(age.v); up.u.uTall.value = 1; } };
}
const LANDS = { high: [0, '#e2a83a', 0.8], mid: [1, '#e5a62c', 0.94], low: [2, '#d9962a', 1.06], scent: [2, '#221a15', 1.12] };
function stopLand(LA, LB) {
  const a = new Group(), b = new Group(), stair = new Group(); a.add(stair); stair.rotation.set(0.16, -0.32, 0); stair.position.y = 0.04;
  const H = [0.62, 0.38, 0.14], w = 0.82, dz = 0.95, crops = [], blocks = [], lift = [0, 1, 2].map(() => ease(0, 6));
  const seeds = sow(rows(4, 3, 0.19, 0.27, 9, 0.4).map(([x, z, f]) => [x, z, f * 0.5]), { stems: 5, grains: 1, seed: 8, leaves: 3 });
  for (let i = 0; i < 3; i++) {
    const g = new Group(); g.position.x = (i - 1) * w; stair.add(g);
    const box = new BoxGeometry(w, H[i], dz, 26, 20, 16); warp(box, (x, y, z) => { const e = (noise(x * 7 + i * 9, y * 9, z * 7) - 0.5) * 0.03; return [x + (Math.abs(x) > w / 2 - 0.01 ? e * 0.4 : 0), y + (y > 0 ? e * 0.5 : 0), z + (Math.abs(z) > dz / 2 - 0.01 ? e * 1.6 : 0)]; });
    paint(box, '#fff', (x, y, z) => { const d = H[i] / 2 - y, n = noise(x * 3 + i * 5, y * 26, z * 3) * 0.7 + noise(x * 15 + i, y * 24, z * 15) * 0.3, n2 = noise(x * 34 + i, y * 40, z * 34); return col(d < 0.035 ? '#7a4a24' : '#b24a20').lerp(col('#d98a4c'), clamp((d - 0.1) * 1.1 + (n - 0.5) * 0.7, 0, 0.75)).multiplyScalar(0.72 + n2 * 0.5); });
    const m = std('#fff', 0.95, 0, { vertexColors: true, emissive: '#c8451a', emissiveIntensity: 0 }); mesh(box, m, g, 0, H[i] / 2, 0); blocks.push(m);
    if (i) { // the bund and the water it holds
      const wt = 0.05 + 0.02 * i, bund = std('#8a4a26', 0.95); for (const [bx, bz, sx, sz] of [[0, dz / 2 - 0.03, w, 0.06], [0, -dz / 2 + 0.03, w, 0.06], [-w / 2 + 0.03, 0, 0.06, dz], [w / 2 - 0.03, 0, 0.06, dz]]) mesh(new BoxGeometry(sx, wt + 0.03, sz), bund, g, bx, H[i] + wt / 2, bz);
      mesh(new BoxGeometry(w - 0.12, wt, dz - 0.12), std('#cfeef0', 0.06, 0.1, { transparent: true, opacity: 0.78 }), g, 0, H[i] + wt / 2, 0);
    }
    const c = crop(seeds, LA, g, { age: 0.5 }); c.position.y = H[i]; crops.push(c);
  }
  const one = sow([[0, 0, 1]], { stems: Q(9, 11, 14), grains: Q(80, 110, 170), seed: 21, leaves: 4 }), big = crop(one, LB, b, { age: 1 }), pop = ease(1, 7); let shown = S.land;
  const dress = () => { const [, husk, tall] = LANDS[shown]; big.u.uHusk.value.set(husk); big.u.uTall.value = tall; }; dress();
  return { a, b, up: [1.42, 1.15], down: [0.86, 1.18], crops: [...crops, big],
    apply() { const [k] = LANDS[S.land]; lift.forEach((e, i) => { e.to = i === k ? 1 : 0; }); if (S.land !== shown) { pop.to = 0; if (reduce) { shown = S.land; dress(); pop.to = 1; } } },
    tick() { if (shown !== S.land && pop.v < 0.04) { shown = S.land; dress(); pop.to = 1; this.splash = 1; } big.scale.setScalar(Math.max(0.001, pop.v)); lift.forEach((e, i) => { crops[i].scale.y = 1 + e.v * 0.55; crops[i].u.uFade.value = 0.62 * (1 - e.v); crops[i].u.uFadeC.value.copy(backU.uS1.value).multiplyScalar(0.8); blocks[i].emissiveIntensity = e.v * 0.22; }); } };
}
/* one grain, close up: x is its length, 1 unit from end to end */
function kernel(kind) {
  const g = new SphereGeometry(0.5, Q(72, 110, 170), Q(48, 64, 110)).rotateZ(PI / 2);
  if (kind === 'husk') warp(g, (x, y, z) => { // two hulls that lock along a seam, five nerves on each, a beak at the tip
    const t = x * 2, r = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.3)), a = Math.atan2(z, y), rib = Math.pow(Math.abs(Math.cos(a * 5)), 26) * 0.013 * r + (Math.sin(x * 210) * Math.sin(a * 44)) * 0.0016 * r, seam = Math.exp(-(((Math.abs(a) - 1.05) / 0.07) ** 2)) * -0.018 * r, R = (0.158 * r + rib + seam) * (1 + t * -0.08);
    return [x * 1.02 + (t > 0.9 ? (t - 0.9) * 0.55 : 0), Math.cos(a) * R * 0.98 + t * t * 0.02 + (t > 0.9 ? (t - 0.9) * 0.2 : 0), Math.sin(a) * R * 0.82]; });
  else if (kind === 'arua' || kind === 'usuna') warp(g, (x, y, z) => { const t = x * 2, r = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.5)), a = Math.atan2(z, y), R = (0.128 * r + Math.pow(Math.abs(Math.cos(a * 2.5)), 8) * 0.005 * r) * (1 - t * 0.05), nick = Math.exp(-(((x + 0.46) / 0.04) ** 2)) * smooth(0, 0.9, Math.cos(a)) * 0.05; return [x * 0.92, Math.cos(a) * R - nick, Math.sin(a) * R * 0.8]; });
  else if (kind === 'chuda') warp(g, (x, y, z) => { const t = x * 2, r = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4)), a = Math.atan2(z, y), e = 1 + (noise(Math.cos(a) * 2.4 + 5, Math.sin(a) * 2.4, t * 4) - 0.5) * 0.35, R = 0.215 * r * e; const Y = Math.cos(a) * R; return [x * 1.02, Y, Math.sin(a) * 0.02 * r + (noise(x * 7, Y * 9, 1) - 0.5) * 0.05 + Y * Y * 0.35]; });
  else warp(g, (x, y, z) => { const t = x * 2, r = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.2)), a = Math.atan2(z, y), n = noise(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6, t * 1.9), n2 = noise(Math.cos(a) * 5, Math.sin(a) * 5 + 3, t * 7), R = 0.205 * r * (0.86 + n * 0.26 + n2 * 0.07) * (1 - Math.exp(-(((a - 1.4) / 0.22) ** 2)) * 0.16); return [x * 1.02, Math.cos(a) * R + t * t * 0.03, Math.sin(a) * R * 0.94]; });
  const c = { husk: (x, y, z) => { const a = Math.atan2(z, y); return col('#dda544').lerp(col('#f6d68c'), Math.pow(Math.abs(Math.cos(a * 5)), 18) * 0.9).lerp(col('#a9661c'), clamp(Math.exp(-(((Math.abs(a) - 1.05) / 0.09) ** 2)) * 0.85 + (Math.abs(x) > 0.46 ? 0.45 : 0), 0, 1)).multiplyScalar(0.86 + noise(x * 50, y * 60, z * 60) * 0.26); },
    arua: (x, y) => col('#dfe3d6').lerp(col('#ffffff'), smooth(0.01, -0.07, y + (noise(x * 9, y * 9) - 0.5) * 0.05)).lerp(col('#e3d9bb'), Math.exp(-(((x + 0.42) / 0.05) ** 2)) * 0.5),
    usuna: (x, y, z) => col('#e9b85c').lerp(col('#f7dc9a'), smooth(-0.1, 0.12, y) * 0.75 + noise(x * 6, y * 6, z * 6) * 0.2).lerp(col('#b87a26'), Math.exp(-(((x + 0.42) / 0.05) ** 2)) * 0.6),
    chuda: (x, y, z) => col('#f2e8cf').lerp(col('#cfae74'), smooth(0.6, 0.85, noise(x * 13, y * 13, 4)) * 0.38).lerp(col('#c79b5c'), smooth(0.19, 0.3, Math.abs(y)) * 0.3),
    mudhi: (x, y, z) => col('#fff8e8').lerp(col('#e2b877'), smooth(0.62, 0.86, noise(x * 5 + 2, y * 7, z * 7)) * 0.75).lerp(col('#b9803f'), Math.abs(x) > 0.49 ? 0.6 : 0) }[kind];
  paint(g, '#fff', c); return g;
}
function stopGrain() {
  const a = new Group(), b = new Group(), spin = new Group(), under = new Group(); a.add(spin); b.add(under); spin.position.y = under.position.y = 0.3; spin.rotation.z = 0.12; under.rotation.z = 0.12;
  const husk = mesh(kernel('husk'), std('#fff', 0.62, 0, { vertexColors: true }), spin); // short stiff hairs, as on real paddy, and the two small scales at its foot
  { const q = husk.geometry.attributes, n = Q(700, 1300, 2600), R = rng(4), h = many(new CylinderGeometry(0.0003, 0.0011, 0.02, 3).translate(0, 0.008, 0), std('#fbe3a8', 0.6), n, husk), up = V(0, 1, 0), nn = V(0, 0, 0); for (let i = 0; i < n; i++) { const k = Math.floor(R() * q.position.count); nn.fromBufferAttribute(q.normal, k); nn.x += 0.9; nn.normalize(); tmp.position.fromBufferAttribute(q.position, k); tmp.quaternion.setFromUnitVectors(up, nn); tmp.scale.setScalar(0.5 + R() * 0.7); tmp.updateMatrix(); h.setMatrixAt(i, tmp.matrix); } tmp.quaternion.identity(); for (const s of [1, -1]) mesh(new SphereGeometry(0.06, 12, 8).scale(1.5, 0.35, 0.5), std('#e9c581', 0.7), husk, -0.47, 0.035 * s, 0.03 * s).rotation.z = 0.5 * s; mesh(new CylinderGeometry(0.012, 0.016, 0.1, 8).rotateZ(PI / 2), std('#a8a04a', 0.7), husk, -0.56, 0.0, 0); }
  const mats = { arua: std('#fff', 0.34, 0, { vertexColors: true, emissive: '#4a5a58', emissiveIntensity: 0.35 }), usuna: std('#fff', 0.18, 0, { vertexColors: true, emissive: '#a05a10', emissiveIntensity: 0.28 }), chuda: std('#fff', 0.8, 0, { vertexColors: true, side: DoubleSide, emissive: '#8a7a58', emissiveIntensity: 0.42 }), mudhi: std('#fff', 0.85, 0, { vertexColors: true, emissive: '#5a4a30', emissiveIntensity: 0.25 }) }, made = {}, pop = ease(1, 7); let shown = S.form;
  const R2 = rng(40), more = Array.from({ length: Q(8, 12, 16) }, (_, i) => { const x = -0.42 + ((i * 0.618) % 1) * 1.22, y = 0.02 + ((i * 0.381 + 0.13) % 1) * 0.5; return [x, y - 0.27, -0.34 - R2() * 0.5, 0.085 + R2() * 0.06, R2() * 6]; }), get = (k) => { if (!made[k]) { const g = kernel(k), m = (made[k] = mesh(g, mats[k], under)); m.side = more.map(([x, y, z, s, r]) => { const o = mesh(g, mats[k], under, x, y, z); o.scale.setScalar(s); o.rotation.z = r; return o; }); } return made[k]; }, view = (k, on) => { const m = get(k); m.visible = on; for (const o of m.side) o.visible = on; }; get(shown); Object.keys(mats).forEach((k, i) => setTimeout(() => { if (!made[k]) view(k, k === shown); }, 900 + i * 260)); let turn = 0, push = 0;
  return { a, b, up: [0.62, 0.6], down: [0.62, 0.6], push: (d) => { push += d; },
    apply() { if (S.form !== shown) { view(S.form, false); pop.to = 0; if (reduce) pop.v = 0; } },
    tick(t, dt) { if (shown !== S.form && pop.v < 0.05) { view(shown, false); shown = S.form; view(shown, true); pop.to = 1; this.splash = 1; } under.scale.setScalar(Math.max(0.001, pop.v)); turn += dt * 0.32 + push * dt; push *= Math.exp(-dt * 2.4); husk.rotation.x = turn; const m = made[shown]; m.rotation.x = shown === 'chuda' ? Math.sin(turn * 0.8) * 0.7 + 0.25 : turn; m.side.forEach((o, i) => { o.rotation.x = turn * (0.7 + i * 0.15) + i; }); spin.position.y = 0.3 + Math.sin(t * 0.7) * 0.012; under.position.y = 0.3 + Math.sin(t * 0.7) * 0.012; } };
}
function bowl(parent) { // a kansa: bell metal, turned and polished
  const pts = [[0, 0.02], [0.2, 0.02], [0.22, 0], [0.26, 0.012], [0.4, 0.09], [0.5, 0.2], [0.55, 0.33], [0.575, 0.36], [0.57, 0.375], [0.535, 0.345], [0.48, 0.21], [0.38, 0.11], [0.24, 0.05], [0, 0.04]].map(([x, y]) => new Vector2(x, y));
  const g = new LatheGeometry(pts, 72), m = std('#f0b858', 0.32, 0.82, { side: DoubleSide, emissive: '#7a4a10', emissiveIntensity: 0.35 }); mesh(g, m, parent); for (const y of [0.17, 0.2]) mesh(new TorusGeometry(0.478 + (y - 0.17) * 0.75, 0.005, 6, 72).rotateX(PI / 2), m, parent, 0, y, 0);
}
let cooked; const riceGeo = () => (cooked ||= new SphereGeometry(1, 7, 5).scale(0.0125, 0.034, 0.0115));
function stopPlate() {
  const a = new Group(), b = new Group(), hot = new Group(), cool = new Group(); a.add(hot); b.add(cool); for (const g of [hot, cool]) { g.rotation.x = 0.5; g.position.y = 0.2; }
  const leaf = (p) => { // a khali: round plate of sal leaves pinned together
    const g = []; for (let i = 0; i < 9; i++) { const f = new CircleGeometry(0.33, 20).scale(0.62, 1, 1); warp(f, (x, y) => [x, y, -Math.abs(x) * 0.12 + 0.01]); paint(f, '#fff', (x, y) => col('#3c6230').lerp(col('#86944a'), noise(x * 9 + i, y * 9) * 0.8).multiplyScalar((Math.abs(x) < 0.008 ? 1.5 : 1) * (0.9 + 0.25 * (Math.sin((y - Math.abs(x) * 0.8) * 60) > 0.85)))); at(f, 0, 0, 0, -PI / 2); f.translate(0, 0, 0.42); f.rotateY(i / 9 * TAU); f.translate(0, 0.004 * (i % 3), 0); g.push(f); } mesh(join(g), std('#fff', 0.7, 0, { vertexColors: true, side: DoubleSide }), p, 0, -0.01, 0); };
  leaf(hot); leaf(cool); bowl(hot); bowl(cool);
  { const n = Q(500, 800, 1300), R = rng(6), im = many(riceGeo(), std('#fffdf4', 0.45, 0, { emissive: '#8a8478', emissiveIntensity: 0.25 }), n, hot); mesh(new SphereGeometry(0.5, 32, 12, 0, TAU, 0, PI / 2).scale(1, 0.52, 1), std('#efeadb', 0.8), hot, 0, 0.27, 0); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * 0.505, q = i * 2.39996, y = 0.27 + 0.27 * Math.sqrt(Math.max(0, 1 - (r / 0.515) ** 2)) + R() * 0.012; put(im, i, Math.cos(q) * r, y, Math.sin(q) * r, R() * 3, R() * 3, R() * 3); } }
  const steam = []; { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tx = new CanvasTexture(c); for (let i = 0; i < 7; i++) { const s = new Sprite(new SpriteMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0 })); a.add(s); steam.push(s); } }
  // pakhala: rice just under cool water
  const water = mesh(new CircleGeometry(0.522, 48).rotateX(-PI / 2), std('#f1efe0', 0.08, 0.05, { transparent: true, opacity: 0.62 }), cool, 0, 0.315, 0); water.renderOrder = 2;
  { const n = Q(420, 650, 1000), R = rng(12), im = many(riceGeo(), std('#fffdf2', 0.5, 0, { emissive: '#7a7566', emissiveIntensity: 0.25 }), n, cool); mesh(new CircleGeometry(0.5, 40).rotateX(-PI / 2), std('#dcd8c4', 0.9), cool, 0, 0.245, 0); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * 0.51, q = i * 2.39996, h = noise(Math.cos(q) * r * 7 + 4, Math.sin(q) * r * 7) * 0.075; put(im, i, Math.cos(q) * r, 0.25 + h + R() * 0.01, Math.sin(q) * r, PI / 2 + (R() - 0.5) * 0.9, R() * 3, R() * 3); } }
  const chilli = (p, x, y, z, ry, c = '#3f8f2c') => { const g = []; for (let i = 0; i < 8; i++) g.push(at(new CylinderGeometry(0.02 * Math.sin((i + 0.6) / 9 * PI) + 0.004, 0.02 * Math.sin((i + 1.6) / 9 * PI) + 0.002, 0.035, 8), i * 0.033 - 0.12, Math.sin(i / 7 * PI) * 0.025, 0, 0, 0, PI / 2)); const m = mesh(join(g), std(c, 0.3), p, x, y, z); m.rotation.y = ry; return m; };
  const onion = (p, x, y, z, r) => { for (let i = 0; i < 3; i++) mesh(new TorusGeometry(r - i * 0.017, 0.006, 6, 28).rotateX(PI / 2), std(i ? '#f3dbe4' : '#a83d6b', 0.4), p, x, y + i * 0.002, z); };
  const badi = (p, list) => { const m = std('#c08a3e', 0.9); for (const [x, y, z, s] of list) mesh(warp(new SphereGeometry(0.045, 10, 8), (a1, b1, c1) => { const k = 0.8 + noise(a1 * 40 + x * 9, b1 * 40, c1 * 40) * 0.5; return [a1 * k, Math.max(b1 * k, -0.02) * 1.1, c1 * k]; }), m, p, x, y, z).scale.setScalar(s); };
  const F = 0.325, tops = { saja: new Group(), basi: new Group(), dahi: new Group(), jeera: new Group() }; for (const g of Object.values(tops)) cool.add(g);
  const lemon = (p, x, y, z, r, tilt) => { const g = new Group(); g.position.set(x, y, z); g.rotation.set(tilt, 0, 0); p.add(g); mesh(new CylinderGeometry(r, r, 0.02, 32), std('#d9d23a', 0.45), g); mesh(new CylinderGeometry(r * 0.93, r * 0.93, 0.021, 32), std('#fbf7d0', 0.5), g); for (let i = 0; i < 8; i++) { const w = mesh(new CircleGeometry(r * 0.82, 6, i / 8 * TAU + 0.06, TAU / 8 - 0.12).rotateX(-PI / 2), std('#e6e06a', 0.25), g, 0, 0.0115, 0); w.position.x = 0; } };
  lemon(tops.saja, -0.12, F + 0.01, 0.1, 0.13, 0.12); lemon(tops.saja, 0.16, F + 0.015, -0.04, 0.12, -0.1); chilli(tops.saja, 0.02, F + 0.005, 0.34, 0.3);
  badi(tops.basi, [[-0.16, F, 0.06, 1.3], [-0.05, F, 0.17, 1.1], [0.07, F, 0.03, 1.4], [-0.08, F, -0.1, 1.1], [0.02, F + 0.03, 0.08, 1]]); onion(tops.basi, 0.24, F, 0.18, 0.09); onion(tops.basi, 0.22, F + 0.006, -0.12, 0.075); chilli(tops.basi, -0.2, F + 0.01, 0.32, -0.3);
  { const g = tops.dahi, curd = mesh(warp(new SphereGeometry(0.33, 40, 20, 0, TAU, 0, PI / 2), (x, y, z) => { const a1 = Math.atan2(z, x), k = 1 + (noise(Math.cos(a1) * 2 + 3, Math.sin(a1) * 2) - 0.5) * 0.4; return [x * k, y * 0.3 + Math.sin(Math.hypot(x, z) * 32 + a1 * 2) * 0.006, z * k]; }), std('#fffefa', 0.28, 0, { emissive: '#8a867c', emissiveIntensity: 0.25 }), g, 0, F - 0.02, 0.02); curd.castShadow = false; chilli(g, 0.02, F + 0.09, 0.05, 0.5, '#c2301c'); const mint = std('#3f8a3a', 0.6, 0, { side: DoubleSide }); for (let i = 0; i < 5; i++) { const m = mesh(new CircleGeometry(0.05, 12).scale(0.6, 1, 1).rotateX(-PI / 2), mint, g, -0.16 + Math.cos(i * 1.4) * 0.05, F + 0.075 + i * 0.006, -0.05 + Math.sin(i * 1.4) * 0.05); m.rotation.y = i * 1.3; } }
  { const g = tops.jeera, R = rng(31), n = 130, im = many(new SphereGeometry(1, 6, 4).scale(0.005, 0.017, 0.005), std('#6b431c', 0.7), n, g); for (let i = 0; i < n; i++) { const r = Math.sqrt(R()) * 0.42, q = R() * TAU; put(im, i, Math.cos(q) * r, F + R() * 0.006, Math.sin(q) * r, PI / 2, 0, R() * 3); } const lf = std('#2f6b2a', 0.45, 0, { side: DoubleSide }); for (const [x, z, r] of [[-0.14, 0.12, 0.4], [0.17, -0.06, 2.2]]) for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, m = mesh(new CircleGeometry(0.052, 14).scale(0.5, 1, 1).translate(0, 0.05, 0).rotateX(-PI / 2), lf, g, x + Math.cos(r) * (i - 3) * 0.034, F + 0.012 + i * 0.001, z - Math.sin(r) * (i - 3) * 0.034); m.rotation.y = r + (s > 0 ? 0.6 : PI - 0.6); } chilli(g, 0.08, F + 0.012, 0.28, 0.2, '#b3261a'); chilli(g, -0.2, F + 0.012, -0.16, 1.0, '#b3261a'); }
  const pop = ease(1, 7); let shown = S.dish; const show = () => { for (const [k, g] of Object.entries(tops)) g.visible = k === shown; water.material.color.set({ saja: '#eef6f0', basi: '#efe9d2', dahi: '#fbf8ee', jeera: '#f0dfb4' }[shown]); water.material.opacity = { saja: 0.4, basi: 0.62, dahi: 0.86, jeera: 0.6 }[shown]; }; show();
  return { a, b, up: [0.72, 1.02], down: [0.72, 0.92], apply() { if (S.dish !== shown) { pop.to = 0; if (reduce) pop.v = 0; } },
    tick(t) { if (shown !== S.dish && pop.v < 0.05) { shown = S.dish; show(); pop.to = 1; this.splash = 1; } const k = Math.max(0.001, pop.v); tops[shown].scale.setScalar(k); tops[shown].position.y = (1 - k) * 0.33; hot.rotation.y = cool.rotation.y = Math.sin(t * 0.22) * 0.25; steam.forEach((s, i) => { const u = (t * 0.13 + i / 7) % 1; s.position.set(Math.sin(i * 2.1 + t * 0.4) * 0.16 * (0.4 + u) + (i % 3 - 1) * 0.1, 0.62 + u * 0.55, 0.05); s.scale.setScalar(0.24 + u * 0.4); s.material.opacity = Math.sin(u * PI) * 0.5; }); } };
}
function stopAgain(LA, LB, first) {
  const a = new Group(), b = new Group(), R = rng(14), cut = crop(first.seeds, LA, a, { age: 1, wind: 0.3 }); cut.u.uCut.value = 1; cut.age(1); crop(first.seeds, LB, b, { age: 0.42 });
  const stack = new Group(); stack.position.set(0.12, 0, -0.1); a.add(stack); // a straw stack: a round wall, a domed roof, and every straw of it
  const prof = (y) => (y < 0.42 ? 0.36 + 0.05 * Math.sin(y / 0.42 * PI * 0.55) : 0.41 * Math.sqrt(Math.max(0, 1 - ((y - 0.42) / 0.58) ** 1.7))), g = new LatheGeometry(Array.from({ length: 24 }, (_, i) => new Vector2(Math.max(0.002, prof(i / 23) * 0.95), i / 23)), 36); mesh(g, std('#b98634', 0.95), stack);
  const n = Q(1400, 2200, 4200), im = many(new BoxGeometry(0.007, 0.3, 0.004).translate(0, -0.12, 0), std('#fff', 0.8), n, stack), c = new Color(); for (let i = 0; i < n; i++) { const y = Math.pow(R(), 0.85), q = R() * TAU, r = prof(y) + R() * 0.012, sl = (prof(y + 0.02) - prof(y - 0.02)) / 0.04; tmp.position.set(Math.cos(q) * r, y + 0.02, Math.sin(q) * r); tmp.rotation.set(0, -q - PI / 2, 0); tmp.rotateX(Math.atan(-sl) * (y > 0.42 ? 1 : 0.4) + (R() - 0.5) * 0.25); tmp.rotateZ((R() - 0.5) * 0.5); tmp.scale.set(1, 0.6 + R() * 0.7, 1); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); im.setColorAt(i, c.set('#e2b050').lerp(col('#a8752a'), R() * 0.75)); }
  mesh(new CylinderGeometry(0.018, 0.022, 0.24, 8), std('#6f4a22', 0.9), stack, 0, 1.06, 0); return { a, b, up: [Q(0.6, 0.6, 1.2), 1.2], down: [Q(0.6, 0.6, 1.2), 0.8] };
}
function stopOrder(LA) {
  const a = new Group(), b = new Group(), hill = new Group(), pile = new Group(); a.add(hill); b.add(pile); hill.rotation.set(0.3, -0.24, 0); pile.rotation.set(0.12, 0.3, 0);
  const MAX = 25, w = 0.42, h = 0.17, dz = 0.34, grow = ease(0, 5), stacks = ease(0, 5); // one tile, one acre: rows of terraces going up the hill
  const tile = paint(warp(new BoxGeometry(w * 0.96, h * 6, dz, 6, 8, 2).translate(0, -h * 3, 0), (x, y, z) => [x, y, z + (noise(x * 9, y * 9) - 0.5) * 0.03]), '#fff', (x, y, z) => (y > -0.012 ? col('#78a83c') : col('#b24a20').lerp(col('#d08048'), noise(x * 14, y * 14) * 0.8).multiplyScalar(0.8 + 0.3 * noise(x * 40, y * 40)))), tiles = many(tile, std('#fff', 0.95, 0, { vertexColors: true }), MAX, hill);
  const tuft = [], TR = rng(2); for (let i = 0; i < Q(50, 70, 110); i++) { const x = (TR() - 0.5) * w * 0.9, z = (TR() - 0.5) * dz * 0.88, q = TR() * TAU, s = 0.075 + TR() * 0.045, l = (TR() - 0.5) * 0.05; const f = new BufferGeometry(); const A = [x - 0.01 * Math.cos(q), 0, z - 0.01 * Math.sin(q)], B = [x + 0.01 * Math.cos(q), 0, z + 0.01 * Math.sin(q)], C = [x + l, s, z + l]; f.setAttribute('position', new BufferAttribute(new Float32Array([...A, ...B, ...C, ...B, ...A, ...C]), 3)); f.setAttribute('normal', new BufferAttribute(new Float32Array(18).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); /* both faces, lit from above */ tuft.push(paint(f, '#fff', (_, y) => (y > 0.01 ? col('#c7cf5a') : col('#4e8428')))); }
  const greens = many(mergeGeometries(tuft), std('#fff', 0.8, 0, { vertexColors: true }), MAX, hill);
  const sackG = () => { const g = new SphereGeometry(0.5, 18, 12); warp(g, (x, y, z) => { const e = (v, p) => Math.sign(v) * Math.abs(v * 2) ** p * 0.5; return [e(x, 0.62) * 1.0 + 0, e(y, 0.72) * 0.36, e(z, 0.6) * 0.62]; }); return paint(g, '#fff', (x, y, z) => (Math.abs(x) < 0.075 ? 0.62 : 1) * (0.86 + 0.18 * (Math.sin(x * 170) > 0) * 1 - 0.1 * (Math.sin(z * 150) > 0)) * (Math.abs(x) > 0.46 ? 0.72 : 1)); };
  const jute = { usuna: '#d9b37a', arua: '#efe3c6', paddy: '#c98f45' }, sackM = std('#fff', 0.92, 0, { vertexColors: true }), sacks = many(sackG(), sackM, 400, pile), s0 = 0.27; let COLS = 5, nT = -1, nS = -1, layout = [], scale = ease(1, 5), up = [1.2, 1], down = [1.2, 1];
  const places = (n) => { const out = [], [cx, cz] = n > 200 ? [9, 5] : n > 100 ? [7, 4] : n > 20 ? [5, 4] : [3, 3]; for (let y = 0; out.length < n; y++) { const c = Math.max(1, cx - Math.floor(y / 2) * (n > 20 ? 1 : 0)), z = cz; for (let k = 0; k < z && out.length < n; k++) for (let i = 0; i < c && out.length < n; i++) out.push([(i - (c - 1) / 2) * s0 * 1.02 + (y % 2 ? 0.02 : -0.02), y, (k - (z - 1) / 2) * s0 * -0.64]); } return out; };
  return { a, b, get up() { return up; }, get down() { return down; },
    apply() {
      const ac = Math.min(MAX, O.acres()), n = O.bags(); if (ac !== nT) { nT = ac; grow.v = reduce ? 1 : 0; grow.to = 1; COLS = Math.max(1, Math.round(Math.sqrt(ac * 1.5))); const r = Math.ceil(ac / COLS), c = Math.min(ac, COLS); up = [Math.max(0.5, c * w * 0.58 + r * 0.05), 0.3 + r * (h + dz * 0.3) + 0.06]; for (let i = 0; i < MAX; i++) { const row = Math.floor(i / COLS), inRow = Math.min(COLS, ac - row * COLS); put(greens, i, 0, -9, 0, 0, 0, 0, 0.0001); if (i < ac) { layout[i] = [((i % COLS) - (inRow - 1) / 2) * w, row * h + 0.2, (r - 1) * dz * 0.5 - row * dz]; } } O.refit = true; }
      if (n !== nS) { nS = n; stacks.v = reduce ? 1 : 0; stacks.to = 1; this.at = places(n); const top = this.at[n - 1][1] + 1, wide = n > 200 ? 9 : n > 100 ? 7 : n > 20 ? 5 : 3; down = [wide * s0 * 0.5 + 0.22, top * s0 * 0.35 + 0.16]; O.refit = true; }
      sackM.color.set(jute[S.rice]);
    },
    tick() { if (grow.v !== this.g || !this.done) { this.g = grow.v; for (let i = 0; i < MAX; i++) { const k = i < nT ? clamp(grow.v * 2.2 - i / nT * 1.15, 0, 1) : 0, e = k * k * (3 - 2 * k), p = layout[i] || [0, 0, 0]; put(tiles, i, p[0], p[1] - (1 - e) * 1.2, p[2], 0, 0, 0, i < nT ? [1, 1, 1] : 0.0001); put(greens, i, p[0], p[1] - (1 - e) * 1.2, p[2], 0, 0, 0, i < nT ? [1, Math.max(0.01, e), 1] : 0.0001); } tiles.instanceMatrix.needsUpdate = greens.instanceMatrix.needsUpdate = true; }
      if (stacks.v !== this.s || !this.done) { this.s = stacks.v; for (let i = 0; i < 400; i++) { const p = this.at[i]; if (!p) { put(sacks, i, 0, 0, 0, 0, 0, 0, 0.0001); continue; } const k = clamp(stacks.v * 2.2 - i / nS * 1.15, 0, 1); put(sacks, i, p[0], (p[1] + 0.5) * s0 * 0.35 + (1 - k) * 0.5, p[2], 0, (hash(i, 1, 2) - 0.5) * 0.12, 0, Math.max(0.0001, s0 * smooth(0, 0.4, k))); } sacks.instanceMatrix.needsUpdate = true; } this.done = true; } };
}
/* ---------- the camera, the light of each stop, and the loop ---------- */
const LIGHT = { // above: sun colour, strength, from where, sky light; then the same in the water. sun: where it stands in the sky [x, y, disc, glow]
  field: { a: ['#fff4dd', 2.1, [-0.7, 0.8, 0.55], 0.95], b: ['#fff0c9', 2.9, [0.75, 0.7, 0.5], 1.0], rain: 1, sun: [0.9, 0.9, 0, 0.35, '#ffffff'] },
  land: { a: ['#ffe2bd', 2.9, [-0.8, 0.75, 0.6], 0.9], b: ['#ffdca4', 3.1, [0.7, 0.75, 0.6], 0.95], sun: [-0.7, 0.75, 1, 0.5, '#fff4de'] },
  days: { a: ['#fff4dd', 2.4, [-0.7, 0.8, 0.55], 0.95], b: ['#fff0c9', 2.9, [0.75, 0.7, 0.5], 1.0], sun: [0.75, 0.95, 0, 0.35, '#fff6da'] },
  grain: { a: ['#fff1d4', 3.1, [-0.7, 0.9, 0.7], 0.95], b: ['#f4fbff', 2.9, [-0.6, 0.9, 0.75], 0.85], sun: [0.5, 0.7, 0, 0.3, '#ffffff'] },
  plate: { a: ['#ffd9a6', 2.6, [-0.7, 0.7, 0.8], 0.75], b: ['#ffeed8', 3.1, [0.7, 0.9, 0.7], 1.05], sun: [0.75, 1.2, 0, 0.1, '#c9d6ff'], night: 1 },
  again: { a: ['#ffd7a0', 3.2, [-0.9, 0.5, 0.45], 0.85], b: ['#fbffe2', 2.6, [-0.7, 0.8, 0.6], 1.0], sun: [-0.62, 0.42, 1, 0.9, '#fff0cf'] },
  order: { a: ['#fff7e4', 3.1, [-0.6, 0.9, 0.6], 1.0], b: ['#fff0d8', 3.0, [-0.6, 0.8, 0.75], 0.95], sun: [0.8, 0.95, 0, 0.35, '#ffffff'] },
};
function hasGL() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
function skyEnv(renderer) {
  const s = new Scene(); s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x9fb0aa, side: BackSide }))); const panel = (w, h, p, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  panel(12, 7, [0, 9, 1], '#ffffff', 2); panel(4, 6, [-8, 4, 5], '#fff0d4', 6); panel(8, 2.5, [8, 2, 4], '#ffe0b4', 2); panel(5, 1.2, [2, 6, 7], '#ffffff', 5); const f = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x4a4036 })); f.rotation.x = -PI / 2; f.position.y = -3; s.add(f); const p = new PMREMGenerator(renderer), e = p.fromScene(s, 0.03).texture; p.dispose(); return e;
}
if (canvas && stage && O && !/[?&]flat\b/.test(location.search) && hasGL()) { try { start(); } catch (e) { html.classList.remove('gl-on'); console.warn('3D could not start', e); } }

function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = SRGBColorSpace; renderer.autoClear = false;
  const env = skyEnv(renderer), FOV = 20, VH = 4, D = VH / 2 / Math.tan(MathUtils.degToRad(FOV / 2)), EYE = 0.13; // VH: world units the screen height shows where the pictures stand
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 60), half = () => { const s = new Scene(), sun = new DirectionalLight('#fff', 3), hemi = new HemisphereLight('#fff', '#888', 1), l = lightU(), root = new Group(); s.add(sun, hemi, root); s.environment = env; return { s, sun, hemi, l, root }; }, A = half(), B = half(); B.root.scale.y = -1; B.hemi.position.set(0, -1, 0);
  const back = new Scene(), flatCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); { const q = new Mesh(new PlaneGeometry(2, 2), backMat); q.frustumCulled = false; back.add(q); }
  const dryCut = [new Plane(V(0, 1, 0), 0)], wetCut = [new Plane(V(0, -1, 0), 0)]; // nothing above reaches under the water, and nothing below comes out
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: Q(0, 2, 4) }); backU.tB.value = target.texture;
  // rain, in front of everything above the line
  const drops = Q(90, 150, 260), rainG = new BufferGeometry(); { const R = rng(77), p = [], e = []; for (let i = 0; i < drops; i++) { const x = (R() - 0.5) * 9, z = (R() - 0.5) * 3 + 0.4, s = R(); p.push(x, s, z, x, s, z); e.push(0, 1); } rainG.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); rainG.setAttribute('e', new BufferAttribute(new Float32Array(e), 1)); }
  const rain = new LineSegments(rainG, new ShaderMaterial({ uniforms: { uT: backU.uT, uRain: backU.uRain, uCX: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'uniform float uT,uCX; attribute float e; varying float vA; void main(){ float y=fract(position.y-uT*(.75+.3*fract(position.y*7.)))*2.7; vA=(1.-e*.9)*smoothstep(0.,.2,y); gl_Position=projectionMatrix*viewMatrix*vec4(position.x+uCX+(y+e*.16)*.05,y+e*.16,position.z,1.); }', fragmentShader: 'uniform float uRain; varying float vA; void main(){ gl_FragColor=vec4(1.,1.,1.,vA*.6*uRain); }' })); rain.frustumCulled = false; A.s.add(rain);

  const N = O.N, stops = [], build = { field: () => stopField(A.l, B.l), land: () => stopLand(A.l, B.l), days: () => stopDays(A.l, B.l, get(O.at('field'))), grain: stopGrain, plate: stopPlate, again: () => stopAgain(A.l, B.l, get(O.at('field'))), order: () => stopOrder(A.l) };
  const get = (i) => { if (!stops[i]) { const s = (stops[i] = build[O.ids[i]]()); s.sa = ease(1, 7); s.sb = ease(1, 7); s.fresh = true; A.root.add(s.a); B.root.add(s.b); s.apply?.(); s.tick?.(0, 0.016); } return stops[i]; };
  let W = 0, H = 0, raf = 0, last = 0, t = 0, dead = false, seen = true, shown = false, ratio = Q(1.25, 2, 1.75), slow = 0; O.refit = true; const roll = ease(0, 4.2), c1 = new Color(), c2 = new Color(), v = new Vector3();
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w !== W || h !== H) { W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); renderer.setSize(w, h, false); const k = renderer.getPixelRatio(); target.setSize(Math.round(w * k), Math.round(h * k)); O.refit = true; } }
  // how large each picture may be: above and below have their own room, and trade it when the world is turned over
  function fit(i) { const s = get(i), u = O.H / VH, room = (box, h) => Math.min(O.w / 2 / box[0], h / box[1]) / u, f = S.flip, e = EYE * u, up = O.up[i], dn = O.down[i]; let a = room(s.up, (f ? dn : up) + e), b = room(s.down, (f ? up : dn) - e); if (s.pair) a = b = Math.min(a, b); s.sa.to = a; s.sb.to = b; if (s.fresh) { s.sa.v = a; s.sb.v = b; s.fresh = false; } }
  function shade(h, k, C, D2, f, flip) { const [sc, si, dir, sky] = C[k], [sc2, si2, dir2, sky2] = D2[k]; c1.set(sc).lerp(c2.set(sc2), f); const n = lerp(si, si2, f), am = lerp(sky, sky2, f); v.set(lerp(dir[0], dir2[0], f), lerp(dir[1], dir2[1], f) * flip, lerp(dir[2], dir2[2], f)).normalize(); h.sun.color.copy(c1); h.sun.intensity = n; h.sun.position.copy(v).multiplyScalar(20); h.hemi.intensity = am * 1.1; h.s.environmentIntensity = am * 0.55; h.l.uSunD.value.copy(v); h.l.uSunC.value.copy(c1).multiplyScalar(n * 0.36); const s1 = k === 'a' ? backU.uS1.value : backU.uW0.value; h.l.uSkyC.value.set('#ffffff').lerp(s1, 0.55).multiplyScalar(am * 0.62); h.l.uGndC.value.set('#8a8a78').lerp(k === 'a' ? backU.uW1.value : backU.uW1.value, 0.5).multiplyScalar(am * 0.5); }
  function frame(ms) {
    raf = 0; if (dead || document.hidden || !seen) { last = 0; return; } if (low && !reduce && last && ms - last < 30) { request(); return; } const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016);
    if (last && shown && !low && ms - last < 400) { slow = slow * 0.97 + (ms - last) * 0.03; if (slow > 42 && !reduce && ratio > 0.9) { slow = 16; ratio = ratio > 1.5 ? 1.35 : ratio > 1.1 ? 1 : 0.8; W = 0; } } // a device that can't keep up gets a coarser picture
    last = ms; if (!reduce) t += dt; O.fake && (t = O.fake); resize(); let busy = O.step(dt); roll.to = S.flip ? PI : 0; if (O.refit) { O.refit = false; for (let k = 0; k < N; k++) if (stops[k]) fit(k); } busy = runEased(dt) || busy;
    const P = O.P, i = clamp(Math.floor(P), 0, N - 1), j = Math.min(N - 1, i + 1), f = clamp(P - i, 0, 1), aspect = O.W / O.H, px = O.H / VH; if (!stops[i]) { get(i); fit(i); } if (f > 0.001 && !stops[j]) { get(j); fit(j); }
    // the camera slides along the line; the words slide by exactly as much
    camera.aspect = W / O.H; const X = P * aspect * VH; camera.position.set(X, EYE, D); camera.quaternion.identity(); camera.rotation.set(0, 0, roll.v); camera.setViewOffset(W, O.H, 0, O.H / 2 - O.y, W, H); camera.updateMatrixWorld(); rain.material.uniforms.uCX.value = X;
    const Ci = O.colours(O.ids[i]), Cj = O.colours(O.ids[j]); ['uS0', 'uS1', 'uW0', 'uW1'].forEach((k, n) => backU[k].value.set(Ci[n]).lerp(c1.set(Cj[n]), f));
    const Li = LIGHT[O.ids[i]], Lj = LIGHT[O.ids[j]], g = (o, k) => o[k] || 0, saja = S.dish === 'saja' ? 0 : 1, same = smooth(100, 119, S.day), sm = (o) => (o === LIGHT.days ? same : 0), nt = (o) => (o.night ? saja : 0), rn = (o) => (o === LIGHT.days ? 0.8 * (1 - smooth(30, 52, S.day)) : g(o, 'rain'));
    backU.uRain.value = reduce ? 0 : lerp(rn(Li), rn(Lj), f); backU.uNight.value = backU.uMoon.value = lerp(nt(Li), nt(Lj), f); backU.uSame.value = lerp(sm(Li), sm(Lj), f); { const a = Li.sun, b = Lj.sun, off = (k) => (O.ox[k] || 0) / px, high = (y, k) => (O.wide ? y : Math.min(y, O.up[k] / px - 0.12)); /* never behind the words */ backU.uSun.value.set(lerp(a[0] * Math.min(1, aspect * 1.25) + off(i) * 1.1, b[0] * Math.min(1, aspect * 1.25) + off(j) * 1.1, f), lerp(high(a[1], i), high(b[1], j), f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)); backU.uSunC.value.set(a[4]).lerp(c1.set(b[4]), f); }
    backU.uT.value = t; backU.uX.value = P * 1.3; backU.uRoll.value = roll.v; backU.uRes.value.set(renderer.domElement.width, renderer.domElement.height); backU.uLine.value = O.y * renderer.getPixelRatio(); backU.uPx.value = px * renderer.getPixelRatio(); backU.uCalm.value = reduce ? 0.5 : 1; for (const r of backU.uR.value) r.z += dt;
    shade(A, 'a', Li, Lj, f, 1); shade(B, 'b', Li, Lj, f, -1); A.l.uSkyC.value.lerp(B.l.uSkyC.value, backU.uSame.value); A.l.uGndC.value.lerp(B.l.uGndC.value, backU.uSame.value); A.l.uSunC.value.lerp(B.l.uSunC.value, backU.uSame.value); if (backU.uSame.value) { v.copy(B.l.uSunD.value); v.y *= -1; A.l.uSunD.value.lerp(v, backU.uSame.value).normalize(); }
    for (let k = 0; k < N; k++) { const s = stops[k]; if (!s) continue; const on = Math.abs(P - k) < 1; s.a.visible = s.b.visible = on; if (!on) continue; const x = k * aspect * VH + (O.ox[k] || 0) / px; s.a.position.x = s.b.position.x = x; const rise = smooth(0.94, 0.35, Math.abs(P - k)); s.a.scale.set(s.sa.v, Math.max(0.001, s.sa.v * rise), s.sa.v); s.b.scale.set(s.sb.v, Math.max(0.001, s.sb.v * rise), s.sb.v); s.tick?.(t, dt); if (s.splash) { s.splash = 0; ring((x - X), -0.12, 1); } }
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.clippingPlanes = wetCut; renderer.render(B.s, camera); renderer.setRenderTarget(null); renderer.clear(); renderer.render(back, flatCam); renderer.clippingPlanes = dryCut; renderer.render(A.s, camera);
    O.frames = (O.frames || 0) + 1; O.busy = busy || eased.some((o) => o.v !== o.to); O.tris = renderer.info.render.triangles; if (!shown) { shown = true; html.classList.add('gl-on'); stage.style.background = ''; let k = 0; const more = () => { while (k < N && stops[k]) k++; if (k < N && !dead) { get(k); fit(k); request(); setTimeout(more, 260); } }; setTimeout(more, 500); }
    if (!reduce || O.busy) request();
  }
  function request() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  document.addEventListener('rua', (e) => { if (e.detail === 'size') O.refit = true; else if (e.detail !== 'wake') { for (const s of stops) s?.apply?.(); O.refit = true; } request(); });
  // a touch on the water makes rings; at the grain it also spins it
  document.addEventListener('rua-touch', ({ detail: [x, y, k] }) => { const u = O.H / VH; let qx = (x - O.W / 2) / u, qy = (O.y - y) / u; if (S.flip) { qx = -qx; qy = -qy; } if (qy < 0.05) ring(qx, Math.min(qy, -0.03), k); const s = stops[O.cur]; s?.push?.(1.4); request(); });
  let lx = 0, ly = 0; stage.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - lx, e.clientY - ly) < (coarse ? 40 : 90)) return; lx = e.clientX; ly = e.clientY; const u = O.H / VH; let qx = (lx - O.W / 2) / u, qy = (O.y - ly) / u; if (S.flip) { qx = -qx; qy = -qy; } if (qy < 0) ring(qx, qy, 0.4); });
  addEventListener('resize', request); document.addEventListener('visibilitychange', () => { last = 0; request(); }); new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = 0; if (seen) request(); }).observe(stage); rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; html.classList.remove('gl-on'); dispatchEvent(new Event('resize')); }); request();
}
