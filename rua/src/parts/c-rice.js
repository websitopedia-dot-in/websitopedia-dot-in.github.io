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
